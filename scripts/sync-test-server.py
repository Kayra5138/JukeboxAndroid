#!/usr/bin/env python3
"""A stand-in for the desktop's side of the sync (docs/sync-protocol.md), to try the phone's
pairing and Sync now before Jukebox Desktop has its own: listens on 127.0.0.1:47123, shows a
typed pairing code and a QR text, and answers the greeting, `ready`, `have` and `even`.

Reached from the phone with `adb reverse tcp:47123 tcp:47123`, the phone typing the address
127.0.0.1:47123: through adb's tunnel, so the PC's firewall is not touched.

Written apart from the phone's Kotlin, with Python's `cryptography`, so that the two meet as two
implementations of the spec.
"""
import base64, hashlib, json, os, secrets, socket, struct, sys, uuid
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
KEYS = os.path.join(os.path.dirname(__file__), "..", ".local", "sync-test-server-keys.json")


def hkdf(ikm, salt, info):
    return HKDF(hashes.SHA256(), 32, salt or None, info.encode()).derive(ikm)


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def unb64(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def recv_exact(conn, n):
    data = b""
    while len(data) < n:
        part = conn.recv(n - len(data))
        if not part:
            raise ConnectionError("closed")
        data += part
    return data


def read_frame(conn):
    length = recv_exact(conn, 4)
    return length, recv_exact(conn, struct.unpack(">I", length)[0])


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 47123
    keys_file = sys.argv[2] if len(sys.argv) > 2 else KEYS
    me = str(uuid.uuid4())
    keys = json.load(open(keys_file)) if os.path.exists(keys_file) else {}
    code = "".join(secrets.choice(ALPHABET) for _ in range(10))
    qr_secret = secrets.token_bytes(32)
    pending = {hashlib.sha256(s).digest()[:8].hex(): s for s in (code.encode(), qr_secret)}
    print(f"code: {code[:5]}-{code[5:]}   address: 127.0.0.1:{port}", flush=True)
    print(f"qr:   jukebox-pair:1?id={me}&name=Test%20desktop&a=127.0.0.1:{port}&s={b64(qr_secret)}", flush=True)
    server = socket.socket()
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind(("127.0.0.1", port))
    server.listen()
    while True:
        conn, _ = server.accept()
        try:
            _, body = read_frame(conn)
            hi = json.loads(body)
            print("hi:", hi, flush=True)
            tag = hi.get("pair")
            if tag in pending:
                key = hkdf(pending[tag], b"", "jukebox pair v1")
            elif hi["id"] in keys:
                key = bytes.fromhex(keys[hi["id"]])
            else:
                print("unknown, closed without a word")
                conn.close()
                continue
            n_s = secrets.token_bytes(32)
            answer = json.dumps({"t": "hi", "v": 1, "id": me, "name": "Test desktop", "kind": "desktop", "n": b64(n_s)}).encode()
            conn.sendall(struct.pack(">I", len(answer)) + answer)
            salt = unb64(hi["n"]) + n_s
            k_cs, k_sc = hkdf(key, salt, "jukebox c2s v1"), hkdf(key, salt, "jukebox s2c v1")
            sent, got = [0], [0]

            def send(obj):
                plain = json.dumps(obj).encode()
                length = struct.pack(">I", len(plain) + 16)
                sealed = ChaCha20Poly1305(k_sc).encrypt(b"\0" * 4 + struct.pack(">Q", sent[0]), plain, length)
                sent[0] += 1
                conn.sendall(length + sealed)

            def receive():
                length, sealed = read_frame(conn)
                plain = ChaCha20Poly1305(k_cs).decrypt(b"\0" * 4 + struct.pack(">Q", got[0]), sealed, length)
                got[0] += 1
                return json.loads(plain)

            ready = receive()
            if ready != {"t": "ready", "n": [hi["n"], b64(n_s)]}:
                print("ready did not echo the nonces:", ready)
                conn.close()
                continue
            send({"t": "ready", "n": [hi["n"], b64(n_s)]})
            if tag in pending:
                keys[hi["id"]] = key.hex()
                json.dump(keys, open(keys_file, "w"))
                del pending[tag]
                print("paired with", hi["name"])
                conn.close()
                continue
            print("connected:", hi["name"])
            while True:
                frame = receive()
                print("got:", frame)
                if frame.get("t") == "have":
                    send({"t": "have", "v": {}})
                    send({"t": "even"})
        except ConnectionError:
            print("connection closed")
        except Exception as error:
            print("error:", error)
        finally:
            conn.close()


if __name__ == "__main__":
    sys.exit(main())
