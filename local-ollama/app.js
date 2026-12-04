const ui = id => document.getElementById(id);
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const state = { results: [], selected: -1, filter: "all", view: "evidence", topK: 1 };
const sampleText = sampleDocuments.map(doc => "## " + doc.title + "\n" + doc.text).join("\n\n");
const sampleJson = JSON.stringify(sampleCases, null, 2);
const blocked = item => !item.supported && ui("policy").value === "enforce";
const policyLabel = item => item.supported ? "Allowed" : blocked(item) ? "Held back" : "Flagged (monitor only)";
const output = item => blocked(item) ? fallback : item.answer;

function chip(label, color) {
    return '<span class="chip ' + color + '">' + label + '</span>';
}

function block(label, text, emphasis = false) {
    return '<div class="block' + (emphasis ? ' callout' : '') + '"><span class="label">' +
        escapeHtml(label) + '</span><p>' + escapeHtml(text) + '</p></div>';
}

function check(label, value) {
    if (value === null) return chip(label + " unscored", "muted");
    return chip(label + (value ? " pass" : " fail"), value ? "good" : "bad");
}

function renderDetail() {
    const item = state.results[state.selected];
    if (!item) {
        ui("detail").innerHTML = '<p class="muted">Select a case to view its results.</p>';
        return;
    }
    const evidence = item.evidence.map((passage, index) =>
        block((index + 1) + ". " + passage.title, passage.text)
    ).join("") || block("Retrieved evidence", "No matching passages.");
    const panes = {
        evidence: evidence + block("Expected answer phrase", item.expected || "No reference answer supplied.") +
            block(item.answerType, item.answer),
        trace: block("1. Retrieve", item.evidence.map(passage => passage.title + " · score " + passage.score +
            " · matches: " + passage.hits.join(", ")).join("\n") || "No matching terms.") +
            block("2. Produce answer", item.answerType + "\n" + item.answer) +
            block("3. Evaluate", "Expected source: " + (item.source || "unscored") + "\n" +
                "Reference answer: " + (item.expected || "unscored") + "\n" + item.reason) +
            block("4. Apply guardrail", policyLabel(item)),
        guardrail: block("Decision", policyLabel(item) + " · " + item.reason, true) +
            block("What the user sees", output(item))
    };
    ui("detail").innerHTML = '<span class="label">' + escapeHtml(item.topic) + '</span><h3>' +
        escapeHtml(item.question) + '</h3><div class="chips">' + check("Retrieval", item.retrieval) +
        check("Answer", item.correct) + check("Grounding", item.supported) + '</div>' +
        (state.view === "evidence" ? block("Guardrail decision", policyLabel(item) + " · " + item.reason, true) : "") +
        panes[state.view];
}

function render() {
    const total = state.results.length;
    const passes = state.results.filter(item => item.passed).length;
    const stats = [["Test cases",total,""], ["Passed",passes,"good"], ["Failed",total-passes,"bad"],
        ["Held back",state.results.filter(blocked).length,"held"]];
    ui("stats").innerHTML = stats.map(([label, value, color]) =>
        '<div class="stat"><span class="muted">' + label + '</span><strong class="' + color + '">' + value + '</strong></div>'
    ).join("");
    const term = ui("search").value.trim().toLowerCase();
    const visible = state.results.map((item,index) => ({ item, index })).filter(({item}) => {
        const matchesFilter = state.filter === "all" || (state.filter === "pass" && item.passed) ||
            (state.filter === "fail" && !item.passed) || (state.filter === "held" && blocked(item));
        return matchesFilter && (item.question + " " + item.topic).toLowerCase().includes(term);
    });
    if (!visible.some(row => row.index === state.selected)) state.selected = visible[0]?.index ?? -1;
    ui("cases").innerHTML = visible.map(({item,index}) =>
        '<button class="case" data-case="' + index + '" aria-pressed="' + (index === state.selected) +
        '"><span>' + escapeHtml(item.question) + '<small>' + escapeHtml(item.topic) + '</small></span>' +
        chip(item.passed ? "Pass" : "Fail", item.passed ? "good" : "bad") + '</button>'
    ).join("") || '<p class="empty muted">No cases match these filters.</p>';
    renderDetail();
}

async function runEvaluation() {
    const controls = ["run", "sample", "mode", "top-k", "documents", "test-cases"];
    controls.forEach(id => ui(id).disabled = true);
    try {
        const documentText = ui("documents").value;
        const caseText = ui("test-cases").value;
        if (documentText.length > 250000 || caseText.length > 100000) {
            throw new Error("Use up to 250,000 characters of source text and 100,000 characters of case JSON.");
        }
        const documents = parseDocuments(documentText);
        const cases = parseCases(caseText, documents);
        const topK = Number(ui("top-k").value);
        const results = [];
        const live = ui("mode").value === "ollama";
        for (const test of cases) {
            let result = evaluate(documents, test, topK);
            if (live) {
                ui("status").textContent = "Generating answer " + (results.length + 1) + " of " + cases.length + "…";
                const response = await fetch("/api/answer", {
                    method: "POST", headers: {"Content-Type": "application/json"},
                    body: JSON.stringify({question:test.question, passages:result.evidence.map(p => p.text)})
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || "Local generation failed.");
                result = evaluate(documents, {...test, candidate:data.answer}, topK);
                result.answerType = "Ollama · " + data.model;
            }
            results.push(result);
        }
        state.results = results;
        state.topK = topK;
        state.selected = 0;
        state.filter = "all";
        ui("search").value = "";
        setPressed("[data-filter]", "filter", "all");
        ui("dataset").textContent = documentText === sampleText && caseText === sampleJson
            ? "Sample university handbook · fictional evidence" : "Custom dataset";
        ui("status").textContent = "Evaluated " + cases.length + " questions across " + documents.length + " sources. " +
            "Top " + topK + " passage" + (topK === 1 ? "" : "s") + " per question.";
        ui("status").classList.remove("bad");
        ui("export").disabled = false;
        render();
    } catch (error) {
        ui("status").textContent = error.message + (state.results.length ? " Showing the last successful run." : "");
        ui("status").classList.add("bad");
    } finally {
        controls.forEach(id => ui(id).disabled = false);
    }
}

function restoreSample() {
    ui("documents").value = sampleText;
    ui("test-cases").value = sampleJson;
    ui("top-k").value = "1";
    ui("mode").value = "local";
    runEvaluation();
}

function setPressed(selector, key, value) {
    document.querySelectorAll(selector).forEach(button =>
        button.setAttribute("aria-pressed", String(button.dataset[key] === value)));
}

function toggleCopilot(open) {
    ui("copilot").hidden = !open;
    ui("chat-open").setAttribute("aria-expanded", String(open));
    ui(open ? "chat-input" : "chat-open").focus();
}

function copilotReply(question, item) {
    if (!item) return "Select a result first so I can explain its evaluation.";
    const prompt = question.toLowerCase();
    if (/guardrail|held back|blocked|monitor/.test(prompt)) {
        return policyLabel(item) + ". " + item.reason + " The user sees: “" + output(item) + "”";
    }
    if (/evidence|source|passage|retriev/.test(prompt)) {
        return item.evidence.length ? item.evidence.map(passage => passage.title + ": “" + passage.text + "”").join(" ")
            : "No passages matched the question. Try different wording or add a source that covers it.";
    }
    const summary = item.passed ? "This case passed the applicable checks." :
        [item.retrieval === false ? "Retrieval missed the expected source, " + item.source + "." : "",
            item.correct === false ? "The answer differs from the expected reference, “" + item.expected + "”." : "",
            !item.supported ? item.reason : ""].filter(Boolean).join(" ");
    return summary + " Answer evaluated: “" + item.answer + "”";
}

function sendToCopilot(question) {
    const item = state.results[state.selected];
    const body = ui("chat-body");
    const user = document.createElement("p");
    user.className = "user";
    user.textContent = question;
    const assistant = document.createElement("p");
    assistant.textContent = (item ? item.topic + " · " : "") + copilotReply(question, item);
    body.append(user, assistant);
    body.scrollTop = body.scrollHeight;
}

function exportReport() {
    const data = { dataset: ui("dataset").textContent, topK: state.topK, policy: ui("policy").value,
        results: state.results.map(item => ({ ...item, decision: policyLabel(item), userVisibleAnswer: output(item) })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "rag-quality-report.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.querySelectorAll("[data-filter]").forEach(button => button.onclick = () => {
    state.filter = button.dataset.filter;
    setPressed("[data-filter]", "filter", state.filter);
    render();
});
document.querySelectorAll("[data-view]").forEach(button => button.onclick = () => {
    state.view = button.dataset.view;
    setPressed("[data-view]", "view", state.view);
    renderDetail();
});
ui("cases").onclick = event => {
    const button = event.target.closest("[data-case]");
    if (!button) return;
    state.selected = Number(button.dataset.case);
    render();
    ui("cases").querySelector('[aria-pressed="true"]')?.focus();
};
ui("search").oninput = render;
ui("policy").onchange = render;
ui("run").onclick = runEvaluation;
ui("sample").onclick = restoreSample;
ui("export").onclick = exportReport;
ui("chat-open").onclick = () => toggleCopilot(ui("copilot").hidden);
ui("chat-close").onclick = () => toggleCopilot(false);
ui("copilot").onkeydown = event => { if (event.key === "Escape") toggleCopilot(false); };
ui("chat-form").onsubmit = event => {
    event.preventDefault();
    const question = ui("chat-input").value.trim();
    if (!question) return;
    sendToCopilot(question);
    ui("chat-input").value = "";
};
document.querySelectorAll("[data-prompt]").forEach(button => button.onclick = () => sendToCopilot(button.dataset.prompt));
restoreSample();
