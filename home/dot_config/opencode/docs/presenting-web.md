# Presenting web work

When an HTML artifact or a web app change is ready to show, serve it and give two URLs:

- `http://localhost:<port>/<path>`
- `http://<magicdns-name>:<port>/<path>`, where `<magicdns-name>` is this machine's `Self.DNSName` from `tailscale status --json`, without the trailing dot.

Bind the server to `0.0.0.0` so both URLs reach it, and request each one before you share it. For a static artifact, run `python3 -m http.server <port> --bind 0.0.0.0 --directory <folder>` in the background. The direct bind is the only tailnet path: leave `tailscale serve` and `tailscale funnel` alone.