# RAG Evaluation & Guardrails Framework | LLM Quality Assurance

[Open the live Streamlit demo](https://rag-evaluation-guardrails-framework.streamlit.app/)

## What does this project do?

This project checks whether answers are backed by source documents. The dashboard shows which passage the system found, why the answer passed or failed, and what the user would see after the guardrail runs.

**RAG** stands for **Retrieval-Augmented Generation**. A RAG system first finds relevant information in documents, then uses that information to answer a question. In this demo, the app finds passages using keyword matching. It evaluates a test answer you provide or uses text extracted from a passage.

## Project flow

```mermaid
flowchart TD
    Q["Start with a question and source documents"] --> R["Find the most relevant passages"]
    R --> A["Use a test answer or extract a passage"]
    A --> E["Evaluate the answer and its evidence"]
    E --> D{"Does the source support the answer?"}
    D -->|Yes| S["Allow the answer"]
    D -->|No| P{"Which guardrail mode is active?"}
    P -->|Hold back| H["Show a fallback message"]
    P -->|Flag and show| F["Show the answer with a flag"]
```

1. **Start with a question.** The demo includes six questions based on a fictional university handbook.
2. **Find relevant passages.** The app looks for keywords from the question and ranks passages by how well they match. You can choose how many passages to check.
3. **Get an answer to evaluate.** The app uses the supplied test answer when available. Otherwise, it extracts text from the highest-ranked passage if it finds a strong enough match. If the match is too weak, it says it couldn't verify an answer.
4. **Run three checks.** The dashboard shows each check separately so you can see where a failure happened.
5. **Apply the guardrail.** If an answer lacks support, **Hold back** replaces it with a fallback message. **Flag and show** displays the answer with a warning.

## The three evaluation checks

| Check | What it asks |
| --- | --- |
| **Source match** | Did the app retrieve the expected source? |
| **Answer correctness** | Does the answer contain the expected phrase, or abstain when the test expects it to? |
| **Source support** | Can the answer be verified against the retrieved text? |

## Example: Why the grade appeal answer fails

**Question:** How many days do I have to appeal a grade?  
**Handbook:** Appeals must be submitted within **10 working days**.  
**Test answer:** “30 days.”

- **Source match passes** because the app finds the Grade appeals section.
- **Answer correctness fails** because “30 days” differs from “10 working days.”
- **Source support fails** because the retrieved passage does not support “30 days.”
- **Hold back** replaces the test answer with “I couldn't verify an answer from the retrieved passages.”

This example shows how the app can find the right source and still catch a wrong answer. Switching to **Flag and show** lets you see the original answer with a warning. The case still counts as a failure.

## What you can see in the dashboard

- **Sources & answer** shows the passages, the expected answer, and the answer being tested.
- **Evaluation steps** explains the retrieval and evaluation decisions.
- **Guardrail decision** shows what the user would actually receive.
- **Export report** downloads the results and guardrail decisions as a JSON file.

With the default settings, **4 of 6 questions pass**. The two failed answers are also the two answers held back by the guardrail.
## Run locally

```bash
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

## How I’d explain this in an interview

> I built a Streamlit dashboard that helps me see why a RAG answer passes or fails. It checks whether the system found the expected source, whether the answer matches the reference, and whether the retrieved text supports it. For example, the app finds the right grade-appeal policy, but the test answer says 30 days instead of 10 working days. The dashboard shows where the answer failed and what the user would see after the guardrail runs.
