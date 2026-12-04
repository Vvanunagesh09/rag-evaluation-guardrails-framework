"""Run two browser checks against a running Streamlit app. Requires websocket-client and Chrome."""
import argparse
import json
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen

import websocket


def wait_for(fn, seconds=25):
    end = time.monotonic() + seconds
    last = None
    while time.monotonic() < end:
        try:
            value = fn()
            if value:
                return value
        except (OSError, ValueError, RuntimeError) as error:
            last = error
        time.sleep(0.2)
    raise RuntimeError(f"Timed out waiting for browser: {last}")


def run(url, chrome):
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        process = subprocess.Popen([chrome, "--headless=new", "--disable-gpu", "--no-first-run",
                                    "--remote-debugging-port=0", "--user-data-dir=" + profile, url],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            port = wait_for(lambda: (Path(profile) / "DevToolsActivePort").read_text().splitlines()[0])
            def target():
                with urlopen(f"http://127.0.0.1:{port}/json/list", timeout=2) as response:
                    return next((t["webSocketDebuggerUrl"] for t in json.load(response) if t["type"] == "page" and t["url"].startswith(url)), None)
            ws = websocket.create_connection(wait_for(target), suppress_origin=True, timeout=5)
            def evaluate(code):
                ws.send(json.dumps({"id":1, "method":"Runtime.evaluate", "params":{
                    "expression":code, "returnByValue":True}}))
                while True:
                    result = json.loads(ws.recv())
                    if result.get("id") == 1:
                        if "exceptionDetails" in result["result"]:
                            raise RuntimeError(str(result["result"]["exceptionDetails"]))
                        return result["result"]["result"].get("value")
            wait_for(lambda: evaluate("""window.frameEl = [...document.querySelectorAll('iframe')].find(f=>f.contentDocument?.querySelector('[data-case]'));
                window.d=frameEl?.contentDocument; !!d && frameEl.getBoundingClientRect().height>300"""))
            evaluate("window.q=s=>d.querySelector(s); q('#run').click(); q('[data-filter=fail]').click(); q('[data-case=\"0\"]').click(); q('[data-view=guardrail]').click()")
            first = evaluate("q('#detail').innerText")
            assert 'Held back' in first and "couldn't verify" in first, first
            evaluate("q('#policy').value='monitor'; q('#policy').dispatchEvent(new Event('change'));")
            assert '30 days.' in evaluate("q('#detail').innerText")
            evaluate("q('#chat-open').click(); q('[data-prompt*=guardrail]').click()")
            assert '30 days.' in evaluate("q('#chat-body').innerText")
            print("PASS 1: unsupported 30-day answer held, monitor reveals it, copilot explains it.")
            evaluate("""q('#chat-close').click(); q('summary').click();
                const tests=JSON.parse(q('#test-cases').value); tests[0].candidate='10 working days.';
                q('#test-cases').value=JSON.stringify(tests); q('#policy').value='enforce';
                q('#policy').dispatchEvent(new Event('change')); q('#run').click(); q('[data-filter=pass]').click();
                q('[data-case="0"]').click(); q('[data-view=evidence]').click();""")
            second = evaluate("q('#detail').innerText")
            assert all(s in second for s in ['Source match pass','Answer pass','Source support pass','Allowed','10 working days']), second
            print("PASS 2: edited 10-working-day answer passes rerun, appears among passed cases and is allowed.")
            ws.close()
        finally:
            process.terminate()
            process.wait(timeout=10)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://localhost:8501")
    parser.add_argument("--chrome", default=shutil.which("google-chrome") or str(Path(os.environ.get("ProgramFiles","")) / "Google/Chrome/Application/chrome.exe"))
    args = parser.parse_args()
    run(args.url, args.chrome)
