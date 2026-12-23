"""The old address of Ivory. The game moved, so this page only links to it."""

import streamlit as st

NEW_GAME = "https://guinacio.github.io/Ivory/"

st.set_page_config(page_title="Ivory has moved", page_icon="🎲")
st.title("Ivory has moved")
st.write("The game has a new version with 3D dice, a computer opponent and pass-and-play.")
st.link_button("Play Ivory", NEW_GAME, type="primary")
st.write("It opens in a new tab. The old leaderboard is in the new game, under High scores.")
