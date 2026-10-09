// Port of xin.crypto.ReedSolomon (NxtChg / ChuckOne, public domain).
const INITIAL_CODEWORD = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const GEXP = [1, 2, 4, 8, 16, 5, 10, 20, 13, 26, 17, 7, 14, 28, 29, 31, 27, 19, 3, 6, 12, 24, 21, 15, 30, 25, 23, 11, 22, 9, 18, 1];
const GLOG = [0, 0, 1, 18, 2, 5, 19, 11, 3, 29, 6, 27, 20, 8, 12, 23, 4, 10, 30, 17, 7, 22, 28, 26, 21, 25, 9, 16, 13, 14, 24, 15];
const CODEWORD_MAP = [3, 2, 1, 0, 7, 6, 5, 4, 13, 14, 15, 16, 12, 8, 9, 10, 11];
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const BASE_32_LENGTH = 13;
const BASE_10_LENGTH = 20;

function gmult(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GEXP[(GLOG[a] + GLOG[b]) % 31];
}

function isCodewordValid(codeword: number[]): boolean {
  let sum = 0;
  for (let i = 1; i < 5; i++) {
    let t = 0;
    for (let j = 0; j < 31; j++) {
      if (j > 12 && j < 27) continue;
      const pos = j > 26 ? j - 14 : j;
      t ^= gmult(codeword[pos], GEXP[(i * j) % 31]);
    }
    sum |= t;
  }
  return sum === 0;
}

export function rsEncode(id: bigint): string {
  const plain = id.toString();
  let length = plain.length;
  const plain10 = new Array<number>(BASE_10_LENGTH).fill(0);
  for (let i = 0; i < length; i++) plain10[i] = plain.charCodeAt(i) - 48;
  let codewordLength = 0;
  const codeword = new Array<number>(INITIAL_CODEWORD.length).fill(0);
  do {
    let newLength = 0;
    let digit32 = 0;
    for (let i = 0; i < length; i++) {
      digit32 = digit32 * 10 + plain10[i];
      if (digit32 >= 32) {
        plain10[newLength] = digit32 >> 5;
        digit32 &= 31;
        newLength++;
      } else if (newLength > 0) {
        plain10[newLength] = 0;
        newLength++;
      }
    }
    length = newLength;
    codeword[codewordLength++] = digit32;
  } while (length > 0);
  const p = [0, 0, 0, 0];
  for (let i = BASE_32_LENGTH - 1; i >= 0; i--) {
    const fb = codeword[i] ^ p[3];
    p[3] = p[2] ^ gmult(30, fb);
    p[2] = p[1] ^ gmult(6, fb);
    p[1] = p[0] ^ gmult(9, fb);
    p[0] = gmult(17, fb);
  }
  for (let i = 0; i < 4; i++) codeword[BASE_32_LENGTH + i] = p[i];
  let out = '';
  for (let i = 0; i < 17; i++) {
    out += ALPHABET[codeword[CODEWORD_MAP[i]]];
    if ((i & 3) === 3 && i < 13) out += '-';
  }
  return out;
}

/** Account id of a Reed-Solomon string (with or without prefix); null if invalid. */
export function rsDecode(rs: string): bigint | null {
  const codeword = INITIAL_CODEWORD.slice();
  let codewordLength = 0;
  const body = rs.toUpperCase().replace(/^XIN-/, '');
  for (const ch of body) {
    const pos = ALPHABET.indexOf(ch);
    if (pos < 0) continue;
    if (codewordLength > 16) return null;
    codeword[CODEWORD_MAP[codewordLength++]] = pos;
  }
  if (codewordLength !== 17 || !isCodewordValid(codeword)) return null;
  let length = BASE_32_LENGTH;
  const c32 = new Array<number>(length);
  for (let i = 0; i < length; i++) c32[i] = codeword[length - i - 1];
  let digits = '';
  do {
    let newLength = 0;
    let digit10 = 0;
    for (let i = 0; i < length; i++) {
      digit10 = digit10 * 32 + c32[i];
      if (digit10 >= 10) {
        c32[newLength] = Math.floor(digit10 / 10);
        digit10 %= 10;
        newLength++;
      } else if (newLength > 0) {
        c32[newLength] = 0;
        newLength++;
      }
    }
    length = newLength;
    digits = String.fromCharCode(digit10 + 48) + digits;
  } while (length > 0);
  const id = BigInt(digits);
  return id < 1n << 64n ? id : null;
}
