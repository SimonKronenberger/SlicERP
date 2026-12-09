# Security

Please report security problems privately via *Security → Report a vulnerability* in this repository, not as a public issue.

- Only the latest release gets fixes.
- The installer is not code-signed. Each release lists its SHA-256 checksum; the built-in update verifies it before installing. A checksum proves the file was not damaged or swapped in transit, not who built it.
- The printer access code for the AMS query is encrypted with Windows (when available) and stored only on that PC.
- Your data is stored unencrypted in the folder you chose.
