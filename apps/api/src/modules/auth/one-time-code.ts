import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

// The codes of apps such as Google Authenticator: RFC 6238, with the settings that all of them understand.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const SECRET_BYTES = 20;
const STEP = 30_000;
const DIGITS = 6;

/** Base32, the way in which these apps take a secret. Works without padding for 20 bytes. */
function encode(bytes: Buffer): string {
  const bits = [...bytes].map((byte) => byte.toString(2).padStart(8, '0')).join('');
  return bits.match(/.{5}/g)!.map((five) => ALPHABET[parseInt(five, 2)]).join('');
}

function decode(text: string): Buffer {
  const bits = [...text].map((letter) => ALPHABET.indexOf(letter).toString(2).padStart(5, '0')).join('');
  return Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
}

export const createSecret = () => encode(randomBytes(SECRET_BYTES));

/** The code of one step, which is 30 seconds long. Steps are counted from 1970. */
export function codeAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac('sha1', decode(secret)).update(counter).digest();
  // The standard lets the last four bits choose which part of the hash becomes the code.
  const offset = hash[hash.length - 1] & 0xf;
  const number = (hash.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS;
  return String(number).padStart(DIGITS, '0');
}

/** The step a code belongs to: this one, or the one before or after, because clocks differ a little. */
export function findStep(secret: string, code: string, now = Date.now()): number | null {
  const current = Math.floor(now / STEP);
  const given = Buffer.from(code);
  const isRight = (step: number) => {
    const expected = Buffer.from(codeAt(secret, step));
    return given.length === expected.length && timingSafeEqual(given, expected);
  };
  return [current, current - 1, current + 1].find(isRight) ?? null;
}
