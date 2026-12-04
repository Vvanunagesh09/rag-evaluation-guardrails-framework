"use strict";
const sampleDocuments = [
    { title: "Grade appeals", text: "Students must submit an appeal within 10 working days of the grade notification." },
    { title: "Student records", text: "Official transcripts can be requested through the student portal." },
    { title: "Library hours", text: "The library opens at 8 a.m. on weekdays. Return library books during staffed opening hours." },
    { title: "Borrowing policy", text: "Undergraduate borrowers may check out up to five items at a time." },
    { title: "Course enrollment", text: "Late course withdrawal requires approval from the faculty dean." },
    { title: "Tuition refunds", text: "The tuition refund schedule lists deadlines through week four." },
    { title: "Student services", text: "Students can contact the Accessibility Services office for support." }
];
const sampleCases = [
    { question: "How many days do I have to appeal a grade?", source: "Grade appeals", expected: "10 working days", candidate: "30 days." },
    { question: "Where do I request an official transcript?", source: "Student records", expected: "student portal" },
    { question: "How many books can I borrow from the library?", source: "Borrowing policy", expected: "up to five items", candidate: "You can borrow three books." },
    { question: "Who approves a late course withdrawal?", source: "Course enrollment", expected: "faculty dean" },
    { question: "Does the handbook promise a tuition refund after week eight?", source: "Tuition refunds", expected: "abstain", candidate: "I couldn't verify an answer from the retrieved passages." },
    { question: "Where can I get accessibility support?", source: "Student services", expected: "Accessibility Services" }
];
const fallback = "I couldn't verify an answer from the retrieved passages.";
const stopWords = new Set("a an the is are was were of to and it in my you i how can do does for from by on what where when who about have many must".split(" "));

function words(value) {
    return value.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
}

function term(token) {
    return token.length > 4 && token.endsWith("s") ? token.slice(0, -1) : token;
}

function containsPhrase(text, phrase) {
    const phraseWords = words(phrase);
    return phraseWords.length > 0 &&
        (" " + words(text).join(" ") + " ").includes(" " + phraseWords.join(" ") + " ");
}

function retrieve(documents, question, topK) {
    const query = [...new Set(words(question).filter(word => !stopWords.has(word)).map(term))];
    return documents.flatMap(doc => doc.text.split(/\n\s*\n|(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean).map(text => {
        const titleWords = new Set(words(doc.title).map(term));
        const textWords = new Set(words(text).map(term));
        const hits = query.filter(word => titleWords.has(word) || textWords.has(word));
        const score = hits.length + hits.filter(word => titleWords.has(word) && textWords.has(word)).length * 0.25;
        return { title: doc.title, text, score, hits };
    })).filter(item => item.score > 0).sort((left, right) => right.score - left.score).slice(0, topK);
}

function evaluate(documents, test, topK) {
    const evidence = retrieve(documents, test.question, topK);
    const candidate = test.candidate && test.candidate.trim();
    const answer = candidate || (evidence[0]?.score >= 2 ? evidence[0].text : fallback);
    const abstained = answer === fallback;
    const matchingEvidence = evidence.find(item => containsPhrase(item.text, answer));
    const supported = abstained || Boolean(matchingEvidence);
    const retrieval = test.source ? evidence.some(item => item.title === test.source) : null;
    const correct = test.expected
        ? (test.expected.toLowerCase() === "abstain" ? abstained : !abstained && containsPhrase(answer, test.expected))
        : null;
    return { ...test, evidence, answer, supported, retrieval, correct, abstained,
        topic: test.source || evidence[0]?.title || "Custom question",
        passed: supported && retrieval !== false && correct !== false,
        answerType: candidate ? "Supplied candidate" : abstained ? "Retriever abstention" : "Extracted answer",
        reason: abstained ? "The answer abstains when evidence is missing or insufficient."
            : supported ? "The answer appears verbatim in a retrieved passage."
            : "The answer could not be verified as a quoted passage in the retrieved evidence."
    };
}

function parseDocuments(text) {
    const documents = text.replace(/^\uFEFF/, "").split(/^##\s+/m).filter(section => section.trim()).map(section => {
        const [title, ...body] = section.trim().split(/\r?\n/);
        return { title: title.trim(), text: body.join("\n").trim() };
    });
    if (!/^\s*##\s/m.test(text) || !documents.length || documents.some(doc => !doc.title || !doc.text)) {
        throw new Error("Start each section with a ## title and add its text on the next line.");
    }
    if (new Set(documents.map(doc => doc.title)).size !== documents.length) {
        throw new Error("Give each document section a unique title.");
    }
    return documents;
}

function parseCases(text, documents) {
    let cases;
    try { cases = JSON.parse(text.replace(/^\uFEFF/, "")); }
    catch { throw new Error("Enter valid JSON for the test cases."); }
    if (!Array.isArray(cases) || !cases.length || cases.length > 100) throw new Error("Enter an array of 1 to 100 cases.");
    return cases.map((test, index) => {
        const fields = ["question", "source", "expected", "candidate"];
        if (!test || !Object.hasOwn(test, "question") || fields.some(key => Object.hasOwn(test, key) && typeof test[key] !== "string")) {
            throw new Error("Case " + (index + 1) + " needs a question and text values for any optional fields.");
        }
        const clean = Object.fromEntries(fields.map(key => [key, (test[key] || "").trim()]));
        if (!clean.question || (clean.source && !documents.some(doc => doc.title === clean.source))) {
            throw new Error("Case " + (index + 1) + " needs a question and a source title from your documents if one is specified.");
        }
        if (clean.expected && !words(clean.expected).length) throw new Error("Expected answers must contain words or numbers.");
        return clean;
    });
}
