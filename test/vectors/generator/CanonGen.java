package xin.crypto;

import java.math.BigInteger;

public class CanonGen {
    static byte[] le(BigInteger n) { byte[] be = n.toByteArray(); byte[] out = new byte[32]; for (int i = 0; i < be.length && i < 33; i++) { int j = be.length - 1 - i; if (i < 32) out[i] = be[j]; } return out; }
    static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }
    public static void main(String[] a) {
        BigInteger p = BigInteger.ONE.shiftLeft(255).subtract(BigInteger.valueOf(19));
        BigInteger order = BigInteger.ONE.shiftLeft(252).add(new BigInteger("27742317777372353535851937790883648493"));
        BigInteger[] keys = {BigInteger.ZERO, p.subtract(BigInteger.ONE), p, p.add(BigInteger.ONE), BigInteger.ONE.shiftLeft(255).subtract(BigInteger.ONE), BigInteger.ONE.shiftLeft(255), BigInteger.ONE.shiftLeft(256).subtract(BigInteger.ONE)};
        StringBuilder o = new StringBuilder("{\"publicKeys\":[");
        for (int i = 0; i < keys.length; i++) { byte[] k = le(keys[i]); o.append(i > 0 ? "," : "").append("[\"").append(hex(k)).append("\",").append(Curve25519.isCanonicalPublicKey(k)).append("]"); }
        o.append("],\"signatures\":[");
        BigInteger[] vs = {BigInteger.ZERO, order.subtract(BigInteger.ONE), order, order.add(BigInteger.ONE), BigInteger.ONE.shiftLeft(253), BigInteger.ONE.shiftLeft(256).subtract(BigInteger.ONE)};
        for (int i = 0; i < vs.length; i++) { byte[] v = new byte[64]; System.arraycopy(le(vs[i]), 0, v, 0, 32); o.append(i > 0 ? "," : "").append("[\"").append(hex(java.util.Arrays.copyOf(v, 32))).append("\",").append(Curve25519.isCanonicalSignature(v)).append("]"); }
        System.out.println(o.append("]}"));
    }
}
