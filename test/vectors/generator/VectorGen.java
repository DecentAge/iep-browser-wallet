package xin.crypto;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import xin.util.Convert;

public class VectorGen {
    static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }
    static byte[] unhex(String h) { byte[] b = new byte[h.length() / 2]; for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16); return b; }

    // Crypto.sign with the key seed instead of SHA256(secretPhrase)
    static byte[] signWithSeed(byte[] message, byte[] keySeed) {
        byte[] P = new byte[32]; byte[] s = new byte[32];
        MessageDigest digest = Crypto.sha256();
        Curve25519.keygen(P, s, keySeed.clone());
        byte[] m = digest.digest(message);
        digest.update(m); byte[] x = digest.digest(s);
        byte[] Y = new byte[32]; Curve25519.keygen(Y, null, x);
        digest.update(m); byte[] h = digest.digest(Y);
        byte[] v = new byte[32]; Curve25519.sign(v, h, x, s);
        byte[] sig = new byte[64]; System.arraycopy(v, 0, sig, 0, 32); System.arraycopy(h, 0, sig, 32, 32);
        return sig;
    }

    static String entry(String kind, String input, byte[] keySeed, byte[] pub, byte[] msg, byte[] sig) {
        long id = Convert.fullHashToId(Crypto.sha256().digest(pub));
        boolean ok = Crypto.verify(sig, msg, pub, true);
        return String.format("{\"kind\":\"%s\",\"input\":\"%s\",\"keySeed\":\"%s\",\"publicKey\":\"%s\",\"accountId\":\"%s\",\"accountRS\":\"%s\",\"message\":\"%s\",\"signature\":\"%s\",\"verified\":%b}",
            kind, input, hex(keySeed), hex(pub), Long.toUnsignedString(id), Convert.rsAccount(id), hex(msg), hex(sig), ok);
    }

    public static void main(String[] a) {
        StringBuilder out = new StringBuilder("[\n");
        String[] phrases = {"test", "correct horse battery staple", "Grüezi mitenand – äöü €", "  spaces  ", "a".repeat(100)};
        String[] msgs = {"", "68656c6c6f", "00ff10203040506070809a"};
        int n = 0;
        for (String p : phrases) for (String m : msgs) {
            byte[] msg = unhex(m);
            byte[] seed = Crypto.sha256().digest(p.getBytes(StandardCharsets.UTF_8));
            byte[] pub = Crypto.getPublicKey(p);
            byte[] sig = Crypto.sign(msg, p);
            out.append(n++ > 0 ? ",\n" : "").append(entry("passphrase", p.replace("\\", "\\\\").replace("\"", "\\\""), seed, pub, msg, sig));
        }
        String[] seeds = {"0000000000000000000000000000000000000000000000000000000000000000", "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
            "2b4be7f19ee27bbf30c667b642d5f4aa69fd169872f8fc3059c08ebae2eb19e7", "1ec9a1b4c7c1d6b4f0e2a3d4c5b6a7980f1e2d3c4b5a69788796a5b4c3d2e1f0"};
        for (String s : seeds) for (String m : msgs) {
            byte[] msg = unhex(m); byte[] seed = unhex(s);
            byte[] pub = Crypto.getPublicKey(seed);
            byte[] sig = signWithSeed(msg, seed);
            out.append(",\n").append(entry("keySeed", s, seed, pub, msg, sig));
        }
        System.out.println(out.append("\n]"));
    }
}
