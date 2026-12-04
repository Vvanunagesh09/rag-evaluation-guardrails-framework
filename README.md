# RAG Quality Lab

Inspect how a retrieval-augmented answer was produced, what the evidence supports, and what the guardrail shows to the user. The navy-and-white Streamlit dashboard ships with six questions and seven fictional university-handbook sources. It uses keyword retrieval and rule-based checks and runs without an API key.

## Dashboard screenshots

- [Evaluation overview](https://chatgpt.com/library?file_id=libfile_c7b9df9b1ca08191ae8c4581ce521108&account_id=personal) shows the six test questions and the run controls.
- [Evaluation steps for a passing case](https://chatgpt.com/library?file_id=libfile_a8aac76c2d508191ad77457bf470207c&account_id=personal) show the transcript answer grounded in Student records.
- [Evaluation steps for a held-back case](https://chatgpt.com/library?file_id=libfile_74cce589f7108191acfdf86f1bf33e71&account_id=personal) show why the grade-appeal answer of 30 days fails when the handbook gives 10 working days.

The screenshot links require access to the original files. To display them publicly on GitHub, upload the three images to `docs/screenshots/` in the repository and use relative Markdown image links, for example `![Evaluation overview](docs/screenshots/overview.webp)`.

## Evaluation workflow

```mermaid
flowchart TD
    Inputs["Documents and test questions"] --> Retrieval["Rank source passages by keyword overlap"]
    Retrieval --> Candidate["Use the supplied answer or extract a source sentence"]
    Candidate --> Checks["Check source match, reference answer and source support"]
    Checks --> Report["Show evaluation results and evidence"]
    Checks --> Policy["Apply the selected guardrail mode"]
```

## Guardrail decisions

```mermaid
flowchart TD
    Verdict{"Is the candidate supported?"}
    Verdict -->|Yes| Allow["Show candidate"]
    Verdict -->|No| Mode{"Unsupported answer setting"}
    Mode -->|Hold back| Replace["Show a fallback message"]
    Mode -->|Flag and show| Flag["Show candidate with a flag"]
```

A deliberate abstention can pass when the test expects one. With the default sample settings, four questions pass and two fail. Both failures are held back. The held-back count overlaps with the failure count.

## Run locally

Open a terminal in the folder containing `app.py`.

```bash
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

You can also open `dashboard/index.html` directly in a browser for the offline dashboard.

## Upload to GitHub

1. Extract the ZIP and create a GitHub repository.
2. Upload the extracted contents to the repository root. Keep `app.py`, `README.md`, and `requirements.txt` at the same level as the `dashboard/` folder.
3. Commit the files to your deployment branch, typically `main`. GitHub renders the flowcharts in this README.

## Deploy on Streamlit Community Cloud

1. Sign in at [Streamlit Community Cloud](https://share.streamlit.io/) and select **Create app**.
2. Choose the option to deploy from an existing GitHub repository. Select your repository and branch.
3. Set **Main file path** to `app.py`, then select **Deploy**. The cloud demo needs no secrets.
4. When the app opens, select **Run evaluation** and confirm that the sample shows six evaluated questions.

[Official deployment instructions](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/deploy)

## Try the review workflow

1. Filter by **Failed** and select the grade-appeal question.
2. Compare **Sources & answer**, **Evaluation steps**, and **Guardrail decision**.
3. Switch from **Hold back** to **Flag and show** to compare what the reader sees.
4. Expand **Edit source documents and test questions** to try your own data. Select **Run evaluation** after editing, or **Export report** to save the current report as JSON.

The bundled QA Copilot explains the selected case with local rules. The `local-ollama/` folder contains a separate optional local integration. See its README to run that version.
