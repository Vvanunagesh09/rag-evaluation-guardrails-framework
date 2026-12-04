# RAG Evaluation & Guardrails Framework | LLM Quality Assurance

**[Open the live Streamlit demo](https://rag-evaluation-guardrails-framework.streamlit.app/)**

An interactive dashboard for evaluating retrieval-augmented generation (RAG) answers. Inspect retrieved passages, check whether an answer matches the reference, and see how guardrails handle unsupported answers.

## What you can explore

- Review six test questions against seven fictional university-handbook sources.
- Inspect the retrieved passage, candidate answer, and evaluation result.
- Compare **Hold back** and **Flag and show** for unsupported answers.
- Edit the sample documents and questions, then export the evaluation report.

## Evaluation workflow

```mermaid
flowchart TD
    A["Question and source documents"] --> B["Rank passages by keyword overlap"]
    B --> C["Use a supplied answer or extract a source sentence"]
    C --> D["Check source match, reference answer, and evidence support"]
    D --> E["Record the result and apply the selected guardrail"]
```

## Guardrail decisions

```mermaid
flowchart TD
    A{"Does the evidence support the answer?"}
    A -->|Yes| B["Show the answer"]
    A -->|No| C{"Which guardrail mode is selected?"}
    C -->|Hold back| D["Show a fallback message"]
    C -->|Flag and show| E["Show the answer with a flag"]
```

With the default settings, **four questions pass and two fail**. The guardrail holds back both failed answers.

## Run locally

```bash
python -m pip install -r requirements.txt
python -m streamlit run app.py
```
