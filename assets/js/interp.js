/* 별자리 운명서 — 해석 문장 생성기 (계산 결과 + 해석 데이터 → 화면용 텍스트) */
(function (root) {
  'use strict';

  function build(DATA) {
    function hasBatchim(s) {
      if (!s) return false;
      var c = s.charCodeAt(s.length - 1) - 0xAC00;
      if (c < 0 || c > 11171) return false;
      return c % 28 !== 0;
    }
    function josa(word, withB, withoutB) { return word + (hasBatchim(word) ? withB : withoutB); }
    function starInfo(name) { return DATA.STARS[name] || null; }
    function palaceLabel(name) { return /궁$/.test(name) ? name : name + '궁'; }
    function starKeyword(name) { var s = DATA.STARS[name]; return s ? s.keyword : name; }
    function brightOf(raw) { return DATA.BRIGHTNESS(raw); }

    function palaceByName(z, name) {
      for (var i = 0; i < z.palaces.length; i++) if (z.palaces[i].name === name) return z.palaces[i];
      return null;
    }
    function starLabel(s) {
      var b = brightOf(s.brightness);
      var out = s.name + '(' + b.label + ')';
      if (s.mutagen) out += ' ' + s.mutagen;
      return out;
    }
    function mutagenSentence(star) {
      if (!star.mutagen) return '';
      var m = DATA.MUTAGEN[star.mutagen];
      if (!m) return '';
      return ' 생년 사화(四化)로 ' + m.label + ' — ' + m.text + '.';
    }
    function oppPalaceOf(z, p) {
      var target = (p.index + 6) % 12;
      for (var i = 0; i < z.palaces.length; i++) if (z.palaces[i].index === target) return z.palaces[i];
      return null;
    }

    /* ── 오행 해설 ── */
    function ohaengSummary(counts) {
      var order = DATA.OHAENG_ORDER;
      var total = 0, missing = [], maxKey = order[0], maxN = -1;
      order.forEach(function (k) { total += counts[k]; if (counts[k] > maxN) { maxN = counts[k]; maxKey = k; } });
      order.forEach(function (k) { if (counts[k] === 0) missing.push(k); });
      var minN = Math.min.apply(null, order.map(function (k) { return counts[k]; }));
      var weak = order.filter(function (k) { return counts[k] === minN; });
      return {
        total: total, missing: missing, maxKey: maxKey, maxN: maxN, weak: weak, minN: minN,
        strongLine: '가장 강한 오행은 ' + maxKey + '(' + DATA.OHAENG[maxKey].hanja + ') — ' + DATA.OHAENG[maxKey].desc + '의 결이에요.',
        weakLine: missing.length
          ? '부족한 오행은 ' + missing.join('·') + ' — ' + DATA.OHAENG[missing[0]].desc + '의 기운을 의식적으로 채워보세요.'
          : '다섯 오행이 모두 있어요. 약한 쪽은 ' + weak.join('·') + ' — ' + DATA.OHAENG[weak[0]].desc + '을 조금만 보태면 균형이 잡혀요.'
      };
    }

    /* ── 궁 한 줄 해석 ── */
    function palaceShort(p, z) {
      var def = DATA.PALACES[p.name] || { hanja: '', text: '', short: '' };
      if (p.majorStars.length) {
        var names = p.majorStars.map(function (s) { return s.name; }).join('·');
        return def.text + ' 이 궁에는 ' + names + '이(가) 자리해 ' + starKeyword(p.majorStars[0].name) + '의 결이 흐릅니다.';
      }
      var opp = oppPalaceOf(z, p);
      var oppN = opp && opp.majorStars.length ? opp.majorStars.map(function (s) { return s.name; }).join('·') : '';
      return def.text + ' 주성이 없이 비어 있어, 대궁(對宮)의 ' + (oppN ? oppN + ' 기운을 빌려 씁니다.' : '기운을 함께 봅니다.');
    }

    /* ── 궁 상세 해석 (명궁·관심 테마 궁) ── */
    function palaceFull(p, z) {
      var def = DATA.PALACES[p.name] || { hanja: '', text: '' };
      var out = { title: palaceLabel(p.name), hanja: def.hanja, branch: p.earthlyBranch, branchHanja: p.branchHanja || '', tags: [], paragraphs: [] };
      out.paragraphs.push(def.text);
      if (p.majorStars.length) {
        p.majorStars.forEach(function (s) {
          var info = starInfo(s.name);
          var b = brightOf(s.brightness);
          out.tags.push(s.name + ' · ' + b.label + (s.mutagen ? ' · ' + s.mutagen : ''));
          if (info) {
            var brightNote = b.tone === 'high' ? ' 밝기가 ' + josa(b.label, '으로', '로') + ' 힘을 잘 받은 자리예요.' : (b.tone === 'low' ? ' 밝기가 ' + josa(b.label, '으로', '로') + ' 장점이 조금 늦게 드러나는 자리예요.' : '');
            out.paragraphs.push(info.core + brightNote + mutagenSentence(s));
            out.paragraphs.push('주의할 점 — ' + info.shadow);
          }
        });
      } else {
        var opp = oppPalaceOf(z, p);
        var oppNames = opp && opp.majorStars.length ? opp.majorStars.map(function (s) { return s.name; }).join('·') : '';
        out.tags.push('무주성');
        if (oppNames) {
          var oi = starInfo(opp.majorStars[0].name);
          out.paragraphs.push('이 궁에는 주성이 앉지 않았어요. 대궁(對宮)에 자리한 ' + josa(oppNames, '을', '를') + ' 빌려 쓰는 구조라, ' + (oi ? oi.core : '') + ' 이 기운이 이 궁의 얼굴이 됩니다.');
        } else {
          out.paragraphs.push('이 궁에는 주성이 앉지 않았어요. 대궁과 삼방의 흐름을 함께 보며 읽는 자리입니다.');
        }
      }
      if (p.minorStars.length) {
        var notes = [];
        p.minorStars.slice(0, 4).forEach(function (s) {
          var key = s.name;
          var note = DATA.MINOR_NOTES[key] || DATA.MINOR_NOTES[key.replace(/\(.*\)/, '')] || DATA.MINOR_NOTES[s.name.split('(')[0]];
          if (note) notes.push(s.name + ' — ' + note);
        });
        if (notes.length) out.paragraphs.push('함께 앉은 별: ' + notes.join(' / ') + '.');
      }
      if (p.isBodyPalace) out.tags.push('신궁');
      return out;
    }

    /* ── 사주 해설 ── */
    function buildSaju(r) {
      var s = r.saju;
      var il = DATA.ILGAN[s.dayGanH] || { title: '', text: '' };
      var oh = ohaengSummary(s.ohaengCount);
      var groups = Object.keys(DATA.SIPSIN_GROUPS).map(function (k) {
        return { key: k, label: DATA.SIPSIN_GROUPS[k].label, hanja: DATA.SIPSIN_GROUPS[k].hanja, count: s.sipsinGroups[k] || 0, text: DATA.SIPSIN_GROUPS[k].text };
      });
      var maxGroup = groups.slice().sort(function (a, b) { return b.count - a.count; })[0];
      var y27 = s.year2027;
      var y27Text = (DATA.YEAR2027[y27.sipsin] || '') +
        ' 2027 정미년의 천간 정(丁)은 일간 ' + s.dayGanH + '에게 ‘' + y27.sipsin + '’으로 작용하고, 지지 미(未)는 토의 기운으로 한 해의 바탕에 안정과 마무리의 결이 깔립니다.';

      return {
        pillars: s.pillars,
        dayMaster: s.dayMaster,
        ilganTitle: il.title, ilganHanja: il.hanja || '', ilganText: il.text,
        ohaeng: {
          counts: s.ohaengCount, order: DATA.OHAENG_ORDER, total: oh.total,
          strongLine: oh.strongLine, weakLine: oh.weakLine, missing: oh.missing
        },
        sipsinGroups: groups, sipsinTop: maxGroup ? maxGroup.label + ' — ' + maxGroup.text : '',
        year2027: { ganzhi: '정미', sipsin: y27.sipsin, text: y27Text },
        daeun: s.daeun,
        timeKnown: s.timeKnown
      };
    }

    /* ── 자미두수 2027 문장 ── */
    function buildZiwei2027(z) {
      var y = z.year2027;
      if (!y) return { text: '2027년 운을 계산하지 못했어요.', short: '' };
      var host = palaceByName(z, y.yearlyPalaceName);
      var hostStars = host && host.majorStars.length ? host.majorStars.map(function (s) { return s.name; }).join('·') : '주성 없음';
      var m = y.mutagen || [];
      var lines = [];
      var ypLabel = palaceLabel(y.yearlyPalaceName);
      lines.push('2027 ' + y.ganzhiH + '년, 유년 명궁이 ' + ypLabel + '에 들어옵니다. ' + (DATA.YEARLY_PALACE_LINE[y.yearlyPalaceName] || ''));
      if (host && host.majorStars.length) {
        lines.push('그 궁에 앉은 ' + josa(hostStars, '이', '가') + ' 올해의 무대가 돼요 — ' + host.majorStars.map(function (s) { return starKeyword(s.name); }).join(' · ') + '.');
      }
      if (m.length === 4) {
        var k = function (n) { return starKeyword(n).split('·')[0]; };
        lines.push('유년 사화는 ' + m[0] + ' 록(祿)·' + m[1] + ' 권(權)·' + m[2] + ' 과(科)·' + m[3] + ' 기(忌) — ' +
          m[0] + '의 ' + k(m[0]) + '에서 기회가 열리고, ' +
          m[1] + '의 ' + k(m[1]) + '에서 주도권을 잡고, ' +
          m[2] + '의 ' + josa(k(m[2]), '으로', '로') + ' 인정받으며, ' +
          m[3] + '의 ' + k(m[3]) + ' 쪽은 집착을 내려놓고 한 박자 쉬어가세요.');
      }
      var shortLine = '유년 명궁 ' + palaceLabel(y.yearlyPalaceName) + ' · ' + hostStars;
      return { text: lines.join(' '), short: shortLine, hostPalace: y.yearlyPalaceName, hostStars: hostStars, mutagen: m };
    }

    /* ── 잠금(유료) 영역 데이터 ── */
    function buildLocked(r) {
      var z = r.ziwei, y = z.year2027;
      var months = [];
      if (y && y.months) {
        y.months.forEach(function (m) {
          var host = null;
          z.palaces.forEach(function (p) { if (p.index === m.palaceIndex) host = p; });
          var stars = host && host.majorStars.length ? host.majorStars.map(function (s) { return s.name; }).join('·') : '주성 없음';
          var text = m.month + '월 ' + m.heavenlyStem + m.earthlyBranch + ' — 월명궁 ' + palaceLabel(m.hostPalaceName) + '(' + stars + '). ' +
            (DATA.YEARLY_PALACE_LINE[m.hostPalaceName] || '') +
            ' 월 사화는 ' + (m.mutagen[0] || '') + ' 록·' + (m.mutagen[1] || '') + ' 권·' + (m.mutagen[2] || '') + ' 과·' + (m.mutagen[3] || '') + ' 기.';
          months.push({ month: m.month, ganzhi: m.heavenlyStem + m.earthlyBranch, palace: m.hostPalaceName, stars: stars, mutagen: m.mutagen, text: text });
        });
      }

      // 연애 전환 시기 후보: 월명궁이 부처궁이 되는 달 + 월 사화(록·과)가 부처궁 주성에 걸리는 달
      var love = [];
      var spouse = palaceByName(z, '부처');
      var spouseStars = spouse && spouse.majorStars ? spouse.majorStars.map(function (s) { return s.name; }) : [];
      if (y && y.months) {
        y.months.forEach(function (m, i) {
          var hit = false, why = '';
          if (m.hostPalaceName === '부처') { hit = true; why = '월명궁이 부처궁에 드는 달'; }
          else if (spouseStars.indexOf(m.mutagen[0]) >= 0) { hit = true; why = m.mutagen[0] + ' 록이 부처궁 주성에 걸리는 달'; }
          else if (spouseStars.indexOf(m.mutagen[2]) >= 0) { hit = true; why = m.mutagen[2] + ' 과가 부처궁 주성에 걸리는 달'; }
          if (hit) {
            var item = months[i];
            love.push({ month: m.month, ganzhi: m.heavenlyStem + m.earthlyBranch, why: why, text: m.month + '월 ' + m.heavenlyStem + m.earthlyBranch + ' — ' + why + '. ' + (item ? item.text : '') });
          }
        });
      }

      // 대한(10년) 상세
      var decades = z.decadalList.map(function (d) {
        var host = palaceByName(z, d.palaceName);
        var st = host && host.majorStars.length ? host.majorStars.map(function (s) { return s.name + '(' + brightOf(s.brightness).label + ')'; }).join('·') : '무주성';
        var kw = host && host.majorStars.length ? host.majorStars.map(function (s) { return starKeyword(s.name).split('·')[0]; }).join('·') : '대궁';
        var isCur = d.yearRange[0] <= 2027 && 2027 <= d.yearRange[1];
        var text = d.ageRange[0] + '–' + d.ageRange[1] + '세 (' + d.yearRange[0] + '–' + d.yearRange[1] + ') · ' + palaceLabel(d.palaceName) + ' ' + d.heavenlyStem + d.earthlyBranch + ' 대운. ' +
          '주성 ' + st + ' — ' + kw + '의 결. ' + (DATA.YEARLY_PALACE_LINE[d.palaceName] || '') +
          ' 대한 사화는 ' + (d.mutagen || []).join('·') + '.';
        return { ageRange: d.ageRange, yearRange: d.yearRange, palaceName: d.palaceName, ganzhi: d.heavenlyStem + d.earthlyBranch, mutagen: d.mutagen, isCurrent: isCur, text: text };
      });

      return { monthly: months, loveMonths: love, decades: decades, currentDecade: z.decadalCurrent };
    }

    /* ── 전체 build ── */
    function buildAll(r) {
      var s = r.saju, z = r.ziwei;
      var name = r.input.name || '당신';
      var theme = null;
      for (var i = 0; i < DATA.THEMES.length; i++) if (DATA.THEMES[i].key === r.input.theme) theme = DATA.THEMES[i];
      if (!theme) theme = DATA.THEMES[0];
      var themePalaceName = theme.palace;

      var sajuPart = buildSaju(r);
      var z2027 = buildZiwei2027(z);
      var soulP = z.palaces.filter(function (p) { return p.index === z.soulIndex; })[0] || palaceByName(z, '명궁');
      var themeP = palaceByName(z, themePalaceName);

      var palaceDetails = {};
      z.palaces.forEach(function (p) { palaceDetails[p.index] = palaceShort(p, z); });

      var soul = palaceFull(soulP, z);
      var themeFull = palaceFull(themeP, z);
      var oneLiner = '2027 정미년은 사주로 ‘' + s.year2027.sipsin + '’, 자미두수로는 유년 명궁이 ' +
        (z.year2027 ? palaceLabel(z.year2027.yearlyPalaceName) : '') + '에 드는 해예요. ' + (DATA.YEAR2027[s.year2027.sipsin] || '');

      var locked = buildLocked(r);

      var share = composeShare(r, sajuPart, z2027, soul, themeFull, theme);

      return {
        name: name,
        greeting: name === '당신' ? '당신의 운명서' : name + '님의 운명서',
        theme: theme, themePalaceName: themePalaceName,
        oneLiner: oneLiner,
        saju: sajuPart,
        ziwei: {
          info: z.info, palaces: z.palaces, soulIndex: z.soulIndex, bodyIndex: z.bodyIndex,
          z2027: z2027, soul: soul, theme: themeFull, palaceDetails: palaceDetails,
          decadalCurrent: z.decadalCurrent
        },
        locked: locked,
        shareText: share
      };
    }

    function composeShare(r, sajuPart, z2027, soul, themeFull, theme) {
      var lines = [];
      var nm = r.input.name ? r.input.name + '님의 ' : '';
      lines.push('✦ 별자리 운명서 — ' + nm + '사주 · 자미두수');
      lines.push(r.solarText + ' / ' + r.lunarText + (r.input.cal === 'lunar' ? ' (입력: 음력)' : '') + ' · ' + r.input.genderLabel + ' · ' + (r.input.timeKnown ? r.saju.pillars[3].ganzhiH + '생(' + r.input.hourName + ')' : '태어난 시간 모름'));
      lines.push('');
      lines.push('[사주팔자] ' + r.saju.chineseDateKorean);
      lines.push('일간 ' + r.saju.dayGanH + '(' + sajuPart.ilganHanja + ') — ' + sajuPart.ilganTitle);
      var oc = sajuPart.ohaeng.counts;
      lines.push('오행 ' + DATA.OHAENG_ORDER.map(function (k) { return k + ' ' + oc[k]; }).join(' · '));
      lines.push('2027 정미년: ' + sajuPart.year2027.sipsin + ' — ' + (DATA.YEAR2027[sajuPart.year2027.sipsin] || ''));
      lines.push('');
      lines.push('[자미두수] ' + r.ziwei.info.fiveElementsClass + ' · 명궁 ' + soul.branch + (soul.branchHanja ? '(' + soul.branchHanja + ')' : ''));
      lines.push('명궁: ' + (soul.tags.length ? soul.tags.join(', ') : '무주성'));
      lines.push('2027: ' + z2027.short);
      lines.push('관심 테마(' + theme.label + ') ' + palaceLabel(theme.palace) + ': ' + (themeFull.tags.length ? themeFull.tags.join(', ') : '무주성'));
      lines.push('');
      lines.push('재미로 보는 운세·명리 참고 콘텐츠 · 별자리 운명서');
      return lines.join('\n');
    }

    /* 궁 요약 (무료 영역 밖의 궁: 궁 뜻 + 주성 키워드) */
    function palaceBrief(p, z) {
      var def = DATA.PALACES[p.name] || { hanja: '', text: '' };
      var out = { title: palaceLabel(p.name), hanja: def.hanja, branch: p.earthlyBranch, branchHanja: p.branchHanja || '', tags: [], paragraphs: [] };
      out.paragraphs.push(def.text);
      if (p.majorStars.length) {
        p.majorStars.forEach(function (s) {
          var info = starInfo(s.name);
          var b = brightOf(s.brightness);
          out.tags.push(s.name + ' · ' + b.label + (s.mutagen ? ' · ' + s.mutagen : ''));
          if (info) out.paragraphs.push(s.name + '(' + info.hanja + ') — ' + info.keyword + '. ' + info.core);
        });
      } else {
        var opp = oppPalaceOf(z, p);
        var oppNames = opp && opp.majorStars.length ? opp.majorStars.map(function (s) { return s.name; }).join('·') : '';
        out.tags.push('무주성');
        if (oppNames) {
          var oi = starInfo(opp.majorStars[0].name);
          out.paragraphs.push('주성이 앉지 않아 대궁(對宮)의 ' + josa(oppNames, '을', '를') + ' 빌려 쓰는 자리예요. ' + (oi ? oi.keyword + ' — ' + oi.core : ''));
        } else {
          out.paragraphs.push('주성이 앉지 않아 대궁과 삼방의 흐름을 함께 보며 읽는 자리예요.');
        }
      }
      if (p.isBodyPalace) out.tags.push('신궁');
      return out;
    }

    return { buildAll: buildAll, buildSaju: buildSaju, buildZiwei2027: buildZiwei2027, buildLocked: buildLocked, palaceFull: palaceFull, palaceBrief: palaceBrief, palaceLabel: palaceLabel };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = build;
  } else {
    root.MYUNGI_INTERP = build(root.MYUNGI_DATA);
  }
})(typeof window !== 'undefined' ? window : globalThis);
