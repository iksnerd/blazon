// The social video's part of the page: its markup, its style and its layout, which page.ts puts into the page it draws. The layout is a script that
// runs in the page, inside the scope of page.ts's script (it uses its `T`, `fitSize`, `setFont` and `seek`), so it is a string and refers to nothing here.

export const SOCIAL_BODY =
  '<div id="logoBox"><img id="logo" alt="" src="__LOGO__"></div><div id="rule"></div><div id="head"></div><div id="subMask" class="mask"><div id="subtitle" class="line"></div></div>';

/** Every word of the headline is in a mask of its own, a box that clips it, so each rises from nowhere; the words wrap as text does, and are never split. */
export const socialStyle = (ink: string): string => `
  #head { position: absolute; margin: 0; padding: 0; color: ${ink}; font-kerning: normal }
  .w { display: inline-block; overflow: hidden; vertical-align: top }
  .wi { display: block; position: relative; white-space: nowrap }`;

export const SOCIAL_LAYOUT = String.raw`
  const layoutSocial = () => {
    // Vertical video (9:16) is covered at the top and the bottom by the app around it, so it keeps more clear there; every side keeps 8% at least
    const isVertical = H >= W * 1.5;
    const unit = Math.min(W, H);
    const safe = { left: Math.round(W * 0.09), right: W - Math.round(W * 0.09), top: Math.round(H * (isVertical ? 0.15 : 0.09)), bottom: H - Math.round(H * (isVertical ? 0.21 : 0.09)) };
    const safeW = safe.right - safe.left, safeH = safe.bottom - safe.top;
    const headLines = isVertical ? 6 : W >= H * 1.3 ? 3 : 4, subLines = isVertical ? 3 : 2;

    const logoH = Math.round(unit * (isVertical ? 0.06 : 0.075)), logoW = Math.round(safeW * 0.4);
    const logoGap = Math.round(unit * 0.05);
    const room = safeH - logoH - logoGap;
    const ruleH = Math.max(4, Math.round(unit * 0.006)), ruleW = Math.round(unit * 0.12);
    const gapRule = Math.round(unit * 0.045), gapSub = Math.round(unit * 0.03);

    const head = el('head'), subtitle = el('subtitle');
    const words = cfg.title.split(/\s+/).filter(Boolean).map((text) => {
      const mask = document.createElement('span');
      const inner = document.createElement('span');
      mask.className = 'w';
      inner.className = 'wi';
      inner.textContent = text;
      mask.appendChild(inner);
      head.appendChild(mask);
      return { mask, inner };
    });
    head.style.width = px(safeW);
    head.style.textWrap = 'balance';
    /** Sets the headline at its current font size: a mask is a line and a little more, so what hangs below the line is not cut */
    const shape = () => {
      const size = parseFloat(head.style.fontSize);
      const lineH = Math.round(size * display.lineHeight);
      const maskH = lineH + Math.round(size * 0.12);
      head.style.lineHeight = px(maskH);
      for (const word of words) {
        Object.assign(word.mask.style, { height: px(maskH), marginRight: px(size * 0.26) });
        word.inner.style.lineHeight = px(lineH);
      }
      return maskH;
    };
    const hasSub = Boolean(cfg.subtitle);
    const subMin = Math.round(unit * 0.022), titleMin = Math.round(unit * 0.05);
    const subReserve = hasSub ? gapSub + Math.round(subMin * body.lineHeight) : 0;
    const t = fitSize(head, display, Math.round(unit * (W >= H * 1.3 ? 0.2 : 0.13)), titleMin, () => {
      const maskH = shape();
      return Math.round(head.offsetHeight / maskH) <= headLines && head.scrollWidth <= head.clientWidth + 1 && head.offsetHeight <= room - ruleH - gapRule - subReserve;
    });
    const maskH = shape();
    const headH = head.offsetHeight;
    let s = { size: 0, fits: true };
    let subH = 0;
    if (hasSub) {
      subtitle.style.width = px(safeW);
      const stackWithout = ruleH + gapRule + headH + gapSub;
      s = fitSize(subtitle, body, Math.round(unit * 0.04), subMin, () => {
        const lineH = parseFloat(subtitle.style.lineHeight);
        return subtitle.offsetHeight <= subLines * lineH + 1 && subtitle.scrollWidth <= subtitle.clientWidth + 1 && stackWithout + subtitle.offsetHeight + Math.round(parseFloat(subtitle.style.fontSize) * 0.12) <= room;
      });
      subH = subtitle.offsetHeight + Math.round(s.size * 0.12);
    }
    const stackH = ruleH + gapRule + headH + (hasSub ? gapSub + subH : 0);
    // The stack starts centered in the safe area; when the logo comes in it settles up to centre in what is left above the logo
    const restTop = safe.top + Math.round((safeH - stackH) / 2);
    const settle = restTop - (safe.top + Math.round((room - stackH) / 2));
    const place = (id, left, topPx, width, height) => Object.assign(el(id).style, { left: px(left), top: px(topPx), width: px(width), height: px(height) });
    place('rule', safe.left, restTop, 0, ruleH);
    place('head', safe.left, restTop + ruleH + gapRule, safeW, headH);
    if (hasSub) place('subMask', safe.left, restTop + ruleH + gapRule + headH + gapSub, safeW, subH);
    // The logo rises into its place from the bottom of the safe area, so it is never below it
    const drop = Math.round(unit * 0.012);
    const logoTop = safe.bottom - logoH - drop;
    place('logoBox', safe.left, logoTop, logoW, logoH);
    seek = (seconds) => {
      const pose = T['social-video'](seconds, cfg.length, cfg.motion, words.length);
      // While it holds, the rule grows by 30% and the headline climbs a little
      const top = restTop - Math.round(settle * pose.lockup) - Math.round(unit * 0.008 * pose.drift);
      Object.assign(el('rule').style, { top: px(top), width: px(ruleW * (1 + 0.3 * pose.drift) * pose.rule) });
      head.style.top = px(top + ruleH + gapRule);
      words.forEach((word, index) => {
        word.inner.style.top = px(pose.wordY[index] * maskH);
        word.inner.style.opacity = String(T.textOpacity(pose.wordY[index]));
      });
      if (hasSub) {
        el('subMask').style.top = px(top + ruleH + gapRule + headH + gapSub);
        subtitle.style.top = px(pose.subtitleY * subH);
        subtitle.style.opacity = String(T.textOpacity(pose.subtitleY));
      }
      el('logoBox').style.opacity = String(pose.lockup);
      el('logoBox').style.top = px(logoTop + pose.logoDrop * drop);
    };
    return { title: t, subtitle: s, subMin, titleMin };
  };
`;
