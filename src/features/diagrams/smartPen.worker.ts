import {
  classifyGeometricShape,
  clusterHandwritingStrokes,
  rasterizeClusterTo28x28,
  type RecognizedGeometricShape,
  type SmartStroke
} from "./smartPenGeometry";

export type SmartPenRequest = {
  id: number;
  strokes: SmartStroke[];
};

export type SmartPenAction =
  | {
      type: "shape";
      strokeIds: string[];
      color: string;
      thickness: number;
      shape: RecognizedGeometricShape;
    }
  | {
      type: "text";
      strokeIds: string[];
      color: string;
      x: number;
      y: number;
      width: number;
      height: number;
      fontSize: number;
      label: string;
    };

export type SmartPenResponse = {
  id: number;
  actions: SmartPenAction[];
  error?: string;
};

type Layer = {
  inDim: number;
  outDim: number;
  scales: Float32Array;
  biases: Float32Array;
  weights: Int8Array;
};

type EmnistModel = {
  chars: string;
  layers: Layer[];
};

let modelPromise: Promise<EmnistModel> | null = null;

async function loadModel(): Promise<EmnistModel> {
  if (!modelPromise) {
    modelPromise = (async () => {
      const res = await fetch("/models/emnist-balanced.bin", { cache: "force-cache" });
      if (!res.ok) {
        throw new Error(`Failed to load EMNIST weights (${res.status})`);
      }
      const buf = await res.arrayBuffer();
      const view = new DataView(buf);
      const magic = String.fromCharCode(
        view.getUint8(0),
        view.getUint8(1),
        view.getUint8(2),
        view.getUint8(3)
      );
      if (magic !== "WFEM") {
        throw new Error("Invalid EMNIST weight header");
      }
      const version = view.getUint16(4, true);
      const numLayers = view.getUint16(6, true);
      const numClasses = view.getUint16(8, true);
      if (version !== 1) throw new Error(`Unsupported EMNIST version ${version}`);

      let offset = 10;
      const charBytes = new Uint8Array(buf, offset, numClasses);
      const chars = Array.from(charBytes, (b) => String.fromCharCode(b)).join("");
      offset += numClasses;

      const layers: Layer[] = [];
      for (let l = 0; l < numLayers; l += 1) {
        const inDim = view.getUint16(offset, true);
        const outDim = view.getUint16(offset + 2, true);
        offset += 4;

        const scalesBytes = outDim * 4;
        const scales = new Float32Array(buf.slice(offset, offset + scalesBytes));
        offset += scalesBytes;

        const biasesBytes = outDim * 4;
        const biases = new Float32Array(buf.slice(offset, offset + biasesBytes));
        offset += biasesBytes;

        const weightsBytes = outDim * inDim;
        const weights = new Int8Array(buf.slice(offset, offset + weightsBytes));
        offset += weightsBytes;

        layers.push({ inDim, outDim, scales, biases, weights });
      }
      return { chars, layers };
    })();
  }
  return modelPromise;
}

function predictProbs(model: EmnistModel, input: Float32Array): Float32Array {
  let vec = input;
  const lastIdx = model.layers.length - 1;
  for (let l = 0; l < model.layers.length; l += 1) {
    const { inDim, outDim, scales, biases, weights } = model.layers[l]!;
    const out = new Float32Array(outDim);
    for (let o = 0; o < outDim; o += 1) {
      let sum = 0;
      const rowOff = o * inDim;
      for (let i = 0; i < inDim; i += 1) {
        sum += vec[i]! * weights[rowOff + i]!;
      }
      const val = sum * scales[o]! + biases[o]!;
      out[o] = l < lastIdx ? (val > 0 ? val : 0) : val;
    }
    vec = out;
  }

  // Softmax
  let maxLogit = -Infinity;
  for (let i = 0; i < vec.length; i += 1) {
    if (vec[i]! > maxLogit) maxLogit = vec[i]!;
  }
  const probs = new Float32Array(vec.length);
  let sumExp = 0;
  for (let i = 0; i < vec.length; i += 1) {
    const e = Math.exp(vec[i]! - maxLogit);
    probs[i] = e;
    sumExp += e;
  }
  const inv = 1 / Math.max(1e-8, sumExp);
  for (let i = 0; i < vec.length; i += 1) {
    probs[i] = probs[i]! * inv;
  }
  return probs;
}

const MERGED_CASE_LETTERS = new Set(["C", "I", "J", "K", "L", "M", "O", "P", "S", "U", "V", "W", "X", "Y", "Z"]);
const LOWER_ONLY_IN_BALANCED = new Set(["a", "b", "d", "e", "f", "g", "h", "n", "q", "r", "t"]);

function formatRecognizedWord(rawChars: string[]): string {
  if (rawChars.length <= 1) return rawChars.join("");
  const hasExplicitLower = rawChars.some((c) => LOWER_ONLY_IN_BALANCED.has(c));
  if (!hasExplicitLower) return rawChars.join("");
  // Keep initial letter case (allows Title Case like "Hello", "Api") and lowercase ambiguous tail letters
  return rawChars
    .map((ch, idx) => (idx > 0 && MERGED_CASE_LETTERS.has(ch) ? ch.toLowerCase() : ch))
    .join("");
}

function topCandidates(
  chars: string,
  probs: Float32Array
): Array<{ ch: string; prob: number; isDigit: boolean }> {
  let best1 = 0;
  let best2 = 1;
  if (probs[best2]! > probs[best1]!) [best1, best2] = [best2, best1];
  for (let i = 2; i < probs.length; i += 1) {
    if (probs[i]! > probs[best1]!) {
      best2 = best1;
      best1 = i;
    } else if (probs[i]! > probs[best2]!) {
      best2 = i;
    }
  }
  const c1 = chars[best1] ?? "?";
  const c2 = chars[best2] ?? "?";
  return [
    { ch: c1, prob: probs[best1]!, isDigit: c1 >= "0" && c1 <= "9" },
    { ch: c2, prob: probs[best2]!, isDigit: c2 >= "0" && c2 <= "9" }
  ];
}

async function recognizeStrokes(strokes: SmartStroke[]): Promise<SmartPenAction[]> {
  if (!strokes.length) return [];

  const actions: SmartPenAction[] = [];
  const handwritingPool: SmartStroke[] = [];

  for (const stroke of strokes) {
    const geo = classifyGeometricShape(stroke, strokes);
    if (geo) {
      actions.push({
        type: "shape",
        strokeIds: [stroke.id],
        color: stroke.color,
        thickness: stroke.thickness,
        shape: geo
      });
    } else {
      handwritingPool.push(stroke);
    }
  }

  if (!handwritingPool.length) return actions;

  const model = await loadModel();
  const lines = clusterHandwritingStrokes(handwritingPool);

  for (const line of lines) {
    const preds = line.clusters.map((cluster) => {
      const bitmap = rasterizeClusterTo28x28(cluster);
      const probs = predictProbs(model, bitmap);
      return topCandidates(model.chars, probs);
    });

    // Context disambiguation for lookalike digit/letter pairs when written inside numeric groups
    const digitVotes = preds.filter((c) => c[0]!.isDigit && c[0]!.prob >= 0.45).length;
    const isNumericContext = preds.length >= 2 && digitVotes >= Math.ceil(preds.length * 0.5);

    const chosen: Array<{ ch: string; prob: number }> = preds.map(([best, second]) => {
      if (
        isNumericContext &&
        !best!.isDigit &&
        second!.isDigit &&
        second!.prob >= 0.2 &&
        (best!.ch === "O" || best!.ch === "I" || best!.ch === "l" || best!.ch === "S" || best!.ch === "Z" || best!.ch === "B")
      ) {
        return { ch: second!.ch, prob: Math.max(best!.prob * 0.9, second!.prob) };
      }
      return { ch: best!.ch, prob: best!.prob };
    });

    const avgProb = chosen.reduce((s, item) => s + item.prob, 0) / chosen.length;
    const minProb = Math.min(...chosen.map((item) => item.prob));
    const singleChar = chosen.length === 1;
    const confident = singleChar ? minProb >= 0.4 : avgProb >= 0.45 && minProb >= 0.26;
    if (!confident) {
      // Preserve raw ink when uncertain
      continue;
    }

    // Reconstruct words separated by spaces
    const rawWords: string[][] = [[]];
    for (let i = 0; i < chosen.length; i += 1) {
      if (i > 0 && line.spaceBefore[i]) {
        rawWords.push([]);
      }
      rawWords[rawWords.length - 1]!.push(chosen[i]!.ch);
    }
    const label = rawWords.map((w) => formatRecognizedWord(w)).join(" ").trim();
    if (!label) continue;

    const lineH = Math.max(24, line.maxY - line.minY);
    const fontSize = Math.max(16, Math.min(38, Math.round(lineH * 0.62)));
    const boxW = Math.max(72, Math.round(line.maxX - line.minX + fontSize * 1.4));
    const boxH = Math.max(36, Math.round(lineH + 16));

    actions.push({
      type: "text",
      strokeIds: line.strokeIds,
      color: line.color,
      x: Math.round(line.minX - 6),
      y: Math.round(line.minY - 6),
      width: boxW,
      height: boxH,
      fontSize,
      label
    });
  }

  return actions;
}

self.onmessage = async (event: MessageEvent<SmartPenRequest>) => {
  const { id, strokes } = event.data;
  try {
    const actions = await recognizeStrokes(strokes);
    const response: SmartPenResponse = { id, actions };
    self.postMessage(response);
  } catch (err) {
    const response: SmartPenResponse = {
      id,
      actions: [],
      error: err instanceof Error ? err.message : "Recognition failed"
    };
    self.postMessage(response);
  }
};

