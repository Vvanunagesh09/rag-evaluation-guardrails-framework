# RAG Quality Lab

Extract the entire ZIP, open the folder containing server.py in VS Code, and select Terminal → New Terminal. Use Python 3.9 or newer.

```powershell
python server.py
```

Open http://127.0.0.1:8503 in a browser. On Windows, try `py server.py` if the python command is unavailable. Press Ctrl+C in the terminal to stop. The offline baseline works immediately, without additional packages or credentials.

## Try an evaluation

1. Select the grade appeal case. Compare the handbook's ten working days with the supplied answer of thirty days.
2. Open Guardrail and switch between Enforce and Monitor only. The displayed answer changes immediately.
3. Open Documents and test cases. Change the first candidate to "10 working days." and click Run evaluation. The reference and grounding checks now pass.
4. Open Ask QA Copilot to see a rule-based explanation for the selected case. Export report downloads the results and passages as JSON.

## Generate real model answers locally

Install and start [Ollama](https://ollama.com/). Download the default model with `ollama pull llama3.2:1b`. Select Local LLM (Ollama) and Run evaluation. Each question and its retrieved passages are sent to the local model through server.py. Its fresh answer replaces the supplied candidate for scoring. To use another installed model, set `$env:OLLAMA_MODEL = "your-model-name"` in PowerShell before starting the server.

## Evaluation rules

The engine splits source text into passages and ranks them by matching query terms. Retrieval passes when the expected source title appears among the top passages. Answer correctness checks whether the expected phrase appears in the candidate after case and punctuation normalization. The reference value "abstain" checks for the standard fallback. Without a supplied candidate, the offline baseline extracts the highest ranking passage or abstains for a weak match.

Grounding checks for a contiguous quote in any retrieved passage, or the designated abstention. Enforce replaces unsupported answers with the fallback. Monitor only displays flagged answers. These checks can reject valid paraphrases or accept misleading excerpts. A passing result measures these specific checks. Missing reference fields are displayed as unscored. The copilot uses case data and rules in both answer modes.

## Source files

- index.html and styles.css contain the dashboard and robot avatar.
- engine.js contains the sample corpus, case definitions, retrieval and scoring.
- app.js handles evaluation runs, dashboard interactions, the copilot and JSON export.
- server.py serves the app and connects optionally to the local Ollama chat endpoint.

Edits to questions and documents live in browser memory. Copy your edited inputs before refreshing. To change the startup dataset, edit sampleDocuments and sampleCases in engine.js.
