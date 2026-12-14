const SITE = "https://pathforhumanity.com";
const ON_SITE = /(^|\.)pathforhumanity\.com$/.test(location.hostname);
const roadLink = (choices, view) => SITE + "/r/" + choices.join("-") + "/" + (view === "t" ? "?v=t" : "");
function roadText(choices, view) {
  const { steps, end, p } = roadOf(choices);
  const lines = ["My road through the future of AI", ""];
  steps.forEach(({ n, i, a }) => lines.push(`${yearOf(n)}  ${(FPQ[n.id] && FPQ[n.id][2][i]) || a.l}`));
  lines.push("", `I ended up in ${end.end}, by ${yearOf(end)}. ${KINDS[end.k].label}.`);
  if (FPE[end.id]) lines.push(`“${FPE[end.id]}”`);
  const lit = end.fic.filter((f) => f[1]).slice(0, 2).map((f) => `${f[0]} (${f[1]})`);
  if (lit.length) lines.push(`Imagined in ${lit.join(" and ")}.`);
  lines.push("", `Odds of this road: ${pct(p)}, about 1 in ${oneIn(p)}.`, `Take your own road: ${roadLink(choices, view)}`);
  return lines.join("\n");
}
// Share: on a phone on the real site, the system share sheet. Everywhere else, a panel with the card, a link and the usual places.
function shareButton(getChoices, view, host, cls) {
  const b = fh("button", cls || "primary", "Share my road"); b.type = "button";
  b.onclick = async () => {
    const ch = getChoices(), code = ch.join("-"), url = roadLink(ch, view), { end, p } = roadOf(ch);
    const short = `I ended up in ${end.end} by ${yearOf(end)}. The odds of my road: about 1 in ${oneIn(p)}. Where does yours lead?`;
    if (ON_SITE && navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: "The Road of AI", text: short, url }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const old = host.querySelector(".sharebox"); if (old) { old.remove(); b.setAttribute("aria-expanded", "false"); return; }
    const box = fh("div", "sharebox"); b.setAttribute("aria-expanded", "true");
    if (ON_SITE) { const img = fh("img", "sharecard"); img.src = "/cards/" + code + ".jpg"; img.alt = "My road's card: " + end.end + ", " + yearOf(end); img.onerror = () => img.remove(); box.append(img); }
    const row = fh("div", "sharerow"), ta = fh("textarea"), msg = fh("p");
    ta.readOnly = true; ta.hidden = true; ta.setAttribute("aria-label", "Ready to copy");
    const copy = (label, val, done) => {
      const c = fh("button", null, label); c.type = "button";
      c.onclick = () => {
        const fallback = () => { ta.value = val; ta.hidden = false; ta.focus(); ta.select(); msg.textContent = "Selected. Copy it and paste it anywhere."; };
        try { navigator.clipboard.writeText(val).then(() => { ta.hidden = true; c.textContent = done; msg.textContent = ""; setTimeout(() => (c.textContent = label), 1800); }, fallback); } catch (e) { fallback(); }
      };
      row.append(c); return c;
    };
    const enc = encodeURIComponent;
    const go = (label, href) => { const a = fh("a", null, label); a.href = href; a.target = "_blank"; a.rel = "noopener"; row.append(a); };
    copy("Copy link", url, "Link copied").classList.add("lead");
    go("X", "https://x.com/intent/post?text=" + enc(short) + "&url=" + enc(url));
    go("LinkedIn", "https://www.linkedin.com/sharing/share-offsite/?url=" + enc(url));
    go("Bluesky", "https://bsky.app/intent/compose?text=" + enc(short + " " + url));
    go("WhatsApp", "https://wa.me/?text=" + enc(short + " " + url));
    go("Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + enc(url));
    copy("Copy my story", roadText(ch, view), "Story copied");
    if (ON_SITE) { const a = fh("a", null, "Save image"); a.href = "/cards/" + code + ".jpg"; a.download = "my-road-of-ai.jpg"; row.append(a); }
    box.append(row, ta, msg); host.append(box);
  };
  return b;
}
