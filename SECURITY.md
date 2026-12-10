# Security

Please report security problems privately via *Security → Report a vulnerability* in this repository, not as a public issue.

- Only the latest release gets fixes.
- The installer is not code-signed. Each release lists its SHA-256 checksum; the built-in update verifies it before installing. A checksum proves the file was not damaged or swapped in transit, not who built it.
- Updates are only installed from `github.com`. When the release ships a signing key (`desktop/update-key.pub.pem`), an update is only installed if its Ed25519 signature (`<installer>.sig`) is valid.
- The printer access code for the AMS query is encrypted with Windows (when available) and stored only on that PC. The printer uses a self-signed certificate, so the connection in your local network is encrypted but the printer's identity is not verified.
- The optional interface for other programs listens only on `127.0.0.1`, only answers read requests with the token, and checks the `Host` header. Its token is stored in plain text in the program folder of your user account.
- The program window only loads its own files (Content Security Policy), cannot navigate to web pages and only accepts requests from its own interface. Documents (PDF) are rendered without JavaScript and without network access.
- Your data is stored unencrypted in the folder you chose.
