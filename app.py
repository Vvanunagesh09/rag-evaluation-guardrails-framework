from pathlib import Path

import streamlit as st

st.set_page_config(page_title="RAG Quality Lab", layout="wide", initial_sidebar_state="collapsed")
st.html("""
<style>
[data-testid="stHeader"] {display:none}
[data-testid="stMainBlockContainer"] {max-width:100%;padding:0}
.stApp {background:#edf2fa}
iframe[title="RAG Quality Lab dashboard"] {border:0;display:block}
</style>
""")
dashboard = Path(__file__).resolve().parent / "dashboard" / "index.html"
st.iframe(dashboard, height=850, alt="RAG Quality Lab dashboard")
