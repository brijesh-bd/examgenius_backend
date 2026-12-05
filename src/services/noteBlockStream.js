// Incremental reader of a streamed notes JSON answer (protocol v2).
//
// The AI writes one JSON object: { "overview": "…", "explanation": [ {…}, … ], "concepts": [ … ], … }.
// This scanner reads each character once (O(n) for the whole answer) and
// reports only COMPLETE pieces:
//   - a top-level string value (overview) once its closing quote arrives;
//   - each element of a top-level array (an explanation section with its
//     visuals, a concept, a table …) once that element is closed.
// It never treats unfinished JSON as a finished block. For the element that
// is still being written it can report a DRAFT made of finished paragraphs
// only (text up to the last blank line), so readers can start early.
import { parsePartialJson } from './partialJson.js';

// `wantsDraft(key)` (optional) is asked BEFORE the open element is parsed:
// parsing it on every chunk would cost O(n) per chunk (O(n²) for a long
// section) on the event loop, so callers throttle here, not after parsing.
export function createBlockExtractor({ onBlock = () => {}, onDraft = null, wantsDraft = null } = {}) {
  let pos = 0;
  let depth = 0;
  let inString = false;
  let escaped = false;
  let stringStart = -1;
  let lastString = null; // [start, end] of the last string closed at depth 1
  let key = null; // current top-level key
  let afterColon = false; // depth 1: a value is expected
  let arrayKey = null;
  let index = 0;
  let elementStart = -1;
  let valueStart = -1; // depth-1 string value start

  const emit = (k, i, text) => {
    try {
      onBlock({ key: k, index: i, value: JSON.parse(text) });
    } catch {
      // Not valid JSON after all: never reported.
    }
  };

  function push(text) {
    for (; pos < text.length; pos++) {
      const ch = text[pos];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') {
          inString = false;
          if (depth === 1) {
            if (valueStart >= 0) {
              emit(key, 0, text.slice(valueStart, pos + 1)); // e.g. overview
              valueStart = -1;
            } else lastString = [stringStart, pos];
          } else if (depth === 2 && arrayKey && elementStart === stringStart) {
            emit(arrayKey, index, text.slice(elementStart, pos + 1)); // string element (tips …)
            elementStart = -1;
          }
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
        stringStart = pos;
        if (depth === 1 && afterColon) {
          valueStart = pos;
          afterColon = false;
        } else if (depth === 2 && arrayKey && elementStart < 0) elementStart = pos;
        continue;
      }
      if (ch === ':' && depth === 1 && lastString) {
        try {
          key = JSON.parse(text.slice(lastString[0], lastString[1] + 1));
        } catch {
          key = null;
        }
        lastString = null;
        afterColon = true;
        continue;
      }
      if (ch === '{' || ch === '[') {
        if (depth === 1 && ch === '[' && afterColon) {
          arrayKey = key;
          index = 0;
          elementStart = -1;
          afterColon = false;
        } else if (depth === 2 && arrayKey && elementStart < 0) {
          elementStart = pos;
        }
        depth++;
        continue;
      }
      if (ch === '}' || ch === ']') {
        depth--;
        if (depth === 2 && arrayKey && elementStart >= 0 && (ch === '}' || ch === ']')) {
          emit(arrayKey, index, text.slice(elementStart, pos + 1));
          elementStart = -1;
        } else if (depth === 1 && ch === ']') {
          arrayKey = null;
        }
        continue;
      }
      if (ch === ',' && depth === 2 && arrayKey) {
        if (elementStart >= 0) {
          // A number / literal element (rare): complete at the comma.
          emit(arrayKey, index, text.slice(elementStart, pos).trim());
          elementStart = -1;
        }
        index++;
        continue;
      }
      if (ch === ',' && depth === 1) {
        afterColon = false;
        continue;
      }
      if (depth === 2 && arrayKey && elementStart < 0 && !/\s/.test(ch)) elementStart = pos; // number / literal
    }
    // Draft of the element being written: finished paragraphs only.
    if (onDraft && arrayKey && elementStart >= 0 && depth > 2 && (!wantsDraft || wantsDraft(arrayKey))) {
      const partial = parsePartialJson(text.slice(elementStart));
      if (partial && typeof partial === 'object') onDraft({ key: arrayKey, index, value: partial });
    }
  }

  return { push };
}

/** Text up to the last paragraph break (never a half-written sentence). */
export function finishedParagraphs(body) {
  const s = String(body ?? '');
  const cut = s.lastIndexOf('\n\n');
  return cut > 0 ? s.slice(0, cut).trimEnd() : '';
}
