/* 별자리 운명서 — 계산 엔진 (100% 클라이언트, 외부 요청 0)
 * 의존: lunar-javascript v1.8.3 (음양력·사주팔자·대운), iztro v2.7.1 (자미두수 12궁·14주성·사화·대한·유년·유월)
 */
(function (root) {
  'use strict';

  var GAN_INFO = {
    '甲': { o: '목', yang: true }, '乙': { o: '목', yang: false },
    '丙': { o: '화', yang: true }, '丁': { o: '화', yang: false },
    '戊': { o: '토', yang: true }, '己': { o: '토', yang: false },
    '庚': { o: '금', yang: true }, '辛': { o: '금', yang: false },
    '壬': { o: '수', yang: true }, '癸': { o: '수', yang: false }
  };
  var ZHI_INFO = {
    '子': { o: '수' }, '丑': { o: '토' }, '寅': { o: '목' }, '卯': { o: '목' },
    '辰': { o: '토' }, '巳': { o: '화' }, '午': { o: '화' }, '未': { o: '토' },
    '申': { o: '금' }, '酉': { o: '금' }, '戌': { o: '토' }, '亥': { o: '수' }
  };
  var GEN = { '목': '화', '화': '토', '토': '금', '금': '수', '수': '목' };
  var CTRL = { '목': '토', '토': '수', '수': '화', '화': '금', '금': '목' };

  var GAN_H = { '甲': '갑', '乙': '을', '丙': '병', '丁': '정', '戊': '무', '己': '기', '庚': '경', '辛': '신', '壬': '임', '癸': '계' };
  var ZHI_H = { '子': '자', '丑': '축', '寅': '인', '卯': '묘', '辰': '진', '巳': '사', '午': '오', '未': '미', '申': '신', '酉': '유', '戌': '술', '亥': '해' };

  var SIPSIN_H = {
    '比肩': '비견', '劫财': '겁재', '食神': '식신', '伤官': '상관',
    '偏财': '편재', '正财': '정재', '七杀': '편관', '偏官': '편관', '正官': '정관',
    '偏印': '편인', '正印': '정인', '日主': '일간'
  };

  // 한국어 천간 → 한자 천간
  var KGAN_TO_H = { '갑': '甲', '을': '乙', '병': '丙', '정': '丁', '무': '戊', '기': '己', '경': '庚', '신': '辛', '임': '壬', '계': '癸' };
  // 한국어 지지 → 한자 지지
  var KZ_TO_H = { '자': '子', '축': '丑', '인': '寅', '묘': '卯', '진': '辰', '사': '巳', '오': '午', '미': '未', '신': '申', '유': '酉', '술': '戌', '해': '亥' };

  function build(lunarLib, iztroLib) {
    var Solar = lunarLib.Solar, Lunar = lunarLib.Lunar, LunarYear = lunarLib.LunarYear;

    /* ── 십성 계산 (일간 기준) ── */
    function sipsin(dayGan, targetGan) {
      var d = GAN_INFO[dayGan], t = GAN_INFO[targetGan];
      if (!d || !t) return '';
      var same = (d.yang === t.yang);
      if (d.o === t.o) return same ? '비견' : '겁재';
      if (GEN[d.o] === t.o) return same ? '식신' : '상관';
      if (CTRL[d.o] === t.o) return same ? '편재' : '정재';
      if (CTRL[t.o] === d.o) return same ? '편관' : '정관';
      return same ? '편인' : '정인';
    }

    function isRealDate(y, m, d) {
      if (!(y >= 1900 && y <= 2100)) return false;
      if (!(m >= 1 && m <= 12)) return false;
      if (!(d >= 1 && d <= 31)) return false;
      var dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return d <= dim;
    }

    function leapMonthOf(y) {
      try { return LunarYear.fromYear(y).getLeapMonth() || 0; } catch (e) { return 0; }
    }

    /* 음력 → 양력. 실패 시 throw 대신 {ok:false, error} */
    function lunarToSolar(y, m, d, isLeap) {
      try {
        var lm = isLeap ? -m : m;
        var l = Lunar.fromYmd(y, lm, d);
        var s = l.getSolar();
        return { ok: true, solar: { y: s.getYear(), m: s.getMonth(), d: s.getDay() } };
      } catch (e) {
        return { ok: false, error: '음력 ' + y + '년 ' + (isLeap ? '윤' : '') + m + '월 ' + d + '일은 존재하지 않는 날짜예요. 날짜를 다시 확인해 주세요.' };
      }
    }

    function solarToLunar(y, m, d) {
      try {
        var s = Solar.fromYmd(y, m, d);
        var l = s.getLunar();
        var lm = l.getMonth();
        return { ok: true, lunar: { y: l.getYear(), m: Math.abs(lm), d: l.getDay(), isLeap: lm < 0 } };
      } catch (e) {
        return { ok: false, error: '날짜를 변환하지 못했어요.' };
      }
    }

    /* ── 사주(四柱) 계산 ── */
    function computeSaju(solar, hour, timeKnown, gender) {
      var sObj = Solar.fromYmdHms(solar.y, solar.m, solar.d, hour, 0, 0);
      var lObj = sObj.getLunar();
      var ec = lObj.getEightChar();
      if (ec.setSect) ec.setSect(2);

      var defs = [
        { key: 'year', label: '년주', gz: ec.getYear(), ss: ec.getYearShiShenGan(), hz: ec.getYearShiShenZhi(), include: true },
        { key: 'month', label: '월주', gz: ec.getMonth(), ss: ec.getMonthShiShenGan(), hz: ec.getMonthShiShenZhi(), include: true },
        { key: 'day', label: '일주', gz: ec.getDay(), ss: '일간', hz: ec.getDayShiShenZhi(), include: true },
        { key: 'time', label: '시주', gz: ec.getTime(), ss: ec.getTimeShiShenGan(), hz: ec.getTimeShiShenZhi(), include: timeKnown }
      ];

      var dayGan = ec.getDayGan();
      var pillars = defs.map(function (p) {
        var gan = p.gz.charAt(0), zhi = p.gz.charAt(1);
        var zhiSs = (p.hz || []).map(function (x) { return SIPSIN_H[x] || x; });
        var ganSs = SIPSIN_H[p.ss] || p.ss;
        return {
          key: p.key, label: p.label, included: p.include,
          gan: gan, zhi: zhi,
          ganH: GAN_H[gan], zhiH: ZHI_H[zhi],
          ganO: GAN_INFO[gan].o, zhiO: ZHI_INFO[zhi].o,
          ganzhiH: GAN_H[gan] + ZHI_H[zhi],
          sipsinGan: ganSs, sipsinZhi: zhiSs,
          sipsinGanCalc: sipsin(dayGan, gan)
        };
      });

      // 오행 분포 (보이는 글자 기준: 천간 + 지지 본기)
      var counts = { '목': 0, '화': 0, '토': 0, '금': 0, '수': 0 };
      pillars.forEach(function (p) {
        if (!p.included) return;
        counts[p.ganO] += 1;
        counts[p.zhiO] += 1;
      });

      // 십성 분포 (천간 3 + 지지 지장간 전체)
      var groupCount = { '비겁': 0, '식상': 0, '재성': 0, '관성': 0, '인성': 0 };
      var gmap = { '비견': '비겁', '겁재': '비겁', '식신': '식상', '상관': '식상', '편재': '재성', '정재': '재성', '편관': '관성', '정관': '관성', '편인': '인성', '정인': '인성' };
      pillars.forEach(function (p) {
        if (!p.included) return;
        if (p.key !== 'day' && gmap[p.sipsinGan]) groupCount[gmap[p.sipsinGan]] += 1;
        p.sipsinZhi.forEach(function (s) { if (gmap[s]) groupCount[gmap[s]] += 1; });
      });

      // 대운
      var daeun = null;
      try {
        var yun = ec.getYun(gender === 'F' ? 0 : 1);
        var dlist = yun.getDaYun() || [];
        var items = [];
        for (var i = 1; i < dlist.length && items.length < 9; i++) {
          var d = dlist[i];
          var gz = d.getGanZhi();
          if (!gz || gz.length < 2) continue;
          items.push({
            gz: gz, gan: gz.charAt(0), zhi: gz.charAt(1),
            ganH: GAN_H[gz.charAt(0)], zhiH: ZHI_H[gz.charAt(1)],
            ganzhiH: GAN_H[gz.charAt(0)] + ZHI_H[gz.charAt(1)],
            sipsin: sipsin(dayGan, gz.charAt(0)),
            startAge: d.getStartAge(), endAge: d.getEndAge(),
            startYear: d.getStartYear(), endYear: d.getEndYear()
          });
        }
        var cur = null;
        for (var k = 0; k < items.length; k++) {
          if (items[k].startYear <= 2027 && 2027 <= items[k].endYear) { cur = items[k]; break; }
        }
        var startSolar = yun.getStartSolar ? yun.getStartSolar() : null;
        daeun = {
          forward: !!yun.isForward(),
          direction: yun.isForward() ? '순행(順行)' : '역행(逆行)',
          startAge: yun.getStartYear(), startMonth: yun.getStartMonth(), startDay: yun.getStartDay(),
          startSolar: startSolar ? startSolar.toYmd() : '',
          items: items, current2027: cur
        };
      } catch (e) {
        daeun = null;
      }

      // 2027 정미년 천간(丁)의 십성
      var y2027 = {
        year: 2027, ganzhi: '정미', gan: '丁', zhi: '未',
        sipsin: sipsin(dayGan, '丁'),
        zhiOhaeng: ZHI_INFO['未'].o
      };

      return {
        pillars: pillars,
        dayGan: dayGan, dayGanH: GAN_H[dayGan],
        dayMaster: { gan: dayGan, h: GAN_H[dayGan], o: GAN_INFO[dayGan].o, yang: GAN_INFO[dayGan].yang },
        ohaengCount: counts,
        sipsinGroups: groupCount,
        daeun: daeun,
        year2027: y2027,
        // 교차 검증용 (iztro/lunar-lite가 계산한 사주와 비교)
        chineseDate: ec.getYear() + ' ' + ec.getMonth() + ' ' + ec.getDay() + ' ' + ec.getTime(),
        chineseDateKorean: pillars.filter(function (p) { return p.included; }).map(function (p) { return p.ganzhiH; }).join(' ') + (timeKnown ? '' : ' (시주 미상)'),
        timeKnown: timeKnown
      };
    }

    /* ── 자미두수 계산 ── */
    function computeZiwei(solar, timeIndex, gender) {
      var gChar = gender === 'F' ? '女' : '男';
      var dateStr = solar.y + '-' + solar.m + '-' + solar.d;
      var ast = iztroLib.astro.bySolar(dateStr, timeIndex, gChar, true, 'ko-KR');
      var base = ast.toJSON();

      var palaces = base.palaces.map(function (p) {
        return {
          index: p.index,
          name: p.name,
          heavenlyStem: p.heavenlyStem,
          earthlyBranch: p.earthlyBranch,
          branchHanja: KZ_TO_H[p.earthlyBranch] || '',
          isBodyPalace: !!p.isBodyPalace,
          isOriginalPalace: !!p.isOriginalPalace,
          majorStars: (p.majorStars || []).map(function (s) {
            return { name: s.name, brightness: s.brightness || '', mutagen: s.mutagen || '' };
          }),
          minorStars: (p.minorStars || []).map(function (s) {
            return { name: s.name, brightness: s.brightness || '', mutagen: s.mutagen || '' };
          }),
          adjectiveStars: (p.adjectiveStars || []).map(function (s) { return { name: s.name }; }),
          decadalRange: p.decadal && p.decadal.range ? p.decadal.range : null,
          changsheng12: p.changsheng12 || '',
          ages: p.ages || []
        };
      });

      var soulIndex = -1, bodyIndex = -1;
      palaces.forEach(function (p) { if (p.name === '명궁') soulIndex = p.index; if (p.name === '부처' || p.name === '재백') {} });

      var soulBranch = base.earthlyBranchOfSoulPalace;
      var bodyBranch = base.earthlyBranchOfBodyPalace;
      palaces.forEach(function (p) {
        if (p.earthlyBranch === soulBranch) soulIndex = p.index;
        if (p.earthlyBranch === bodyBranch) bodyIndex = p.index;
      });

      var info = {
        gender: base.gender,
        solarDate: base.solarDate,
        lunarDate: base.lunarDate,
        chineseDate: base.chineseDate,
        time: base.time,
        timeRange: base.timeRange,
        sign: base.sign,
        zodiac: base.zodiac,
        soul: base.soul,       // 명주(命主)
        body: base.body,       // 신주(身主)
        fiveElementsClass: base.fiveElementsClass, // 오행국
        soulBranch: soulBranch,
        bodyBranch: bodyBranch
      };

      // 대한 목록
      var decadalList = [];
      try {
        decadalList = (ast.decadalList() || []).map(function (d, i) {
          return {
            order: i,
            palaceName: d.palaceName,
            ageRange: d.ageRange,
            yearRange: d.yearRange,
            heavenlyStem: d.heavenlyStem,
            earthlyBranch: d.earthlyBranch,
            ganzhiH: (GAN_H[KGAN_TO_H[d.heavenlyStem] || ''] || '') + (ZHI_H[KZ_TO_H[d.earthlyBranch] || ''] || ''),
            mutagen: d.mutagen || []
          };
        });
      } catch (e) { decadalList = []; }

      // 2027 유년 + 유월
      var y2027 = null;
      try {
        var h = ast.horoscope('2027-06-15');
        var yearly = h.yearly;
        var yearlyPalaceIndex = yearly.index;
        var mlist = ast.monthlyList(2027) || [];
        var months = mlist.map(function (m) {
          return {
            month: m.month,
            isLeapMonth: !!m.isLeapMonth,
            part: m.part || 'normal',
            heavenlyStem: m.heavenlyStem,
            earthlyBranch: m.earthlyBranch,
            palaceIndex: m.index,
            palaceName: m.palaceNames ? m.palaceNames[m.index] : '',
            mutagen: m.mutagen || []
          };
        });
        // 월명궁이 실제로 앉는 본명 궁의 이름
        months.forEach(function (m) {
          var natal = palaces.filter(function (p) { return p.index === m.palaceIndex; })[0];
          m.hostPalaceName = natal ? natal.name : '';
        });
        y2027 = {
          year: 2027,
          heavenlyStem: yearly.heavenlyStem,
          earthlyBranch: yearly.earthlyBranch,
          ganzhiH: (GAN_H[KGAN_TO_H[yearly.heavenlyStem] || ''] || '') + (ZHI_H[KZ_TO_H[yearly.earthlyBranch] || ''] || ''),
          yearlyIndex: yearlyPalaceIndex,
          // 2027 유년 명궁이 앉는 '본명 12궁'의 이름 (예: 재백궁)
          yearlyPalaceName: (palaces.filter(function (p) { return p.index === yearlyPalaceIndex; })[0] || {}).name || '',
          yearlyPalaceIndex: yearlyPalaceIndex,
          mutagen: yearly.mutagen || [],
          months: months,
          decadal: h.decadal ? { index: h.decadal.index, heavenlyStem: h.decadal.heavenlyStem, earthlyBranch: h.decadal.earthlyBranch, mutagen: h.decadal.mutagen || [] } : null
        };
      } catch (e) {
        y2027 = null;
      }

      var decadalCurrent = null;
      decadalList.forEach(function (d) {
        if (d.yearRange && d.yearRange[0] <= 2027 && 2027 <= d.yearRange[1]) decadalCurrent = d;
      });

      return {
        info: info, palaces: palaces, soulIndex: soulIndex, bodyIndex: bodyIndex,
        decadalList: decadalList, decadalCurrent: decadalCurrent, year2027: y2027
      };
    }

    /* ── 최종 compute ── */
    function compute(input) {
      var warnings = [];
      var errors = [];
      var cal = input.cal === 'lunar' ? 'lunar' : 'solar';
      var y = +input.y, m = +input.m, d = +input.d;
      var isLeap = !!input.isLeap && cal === 'lunar';
      var hourIndex = (input.hourIndex === null || input.hourIndex === undefined || input.hourIndex === '') ? null : +input.hourIndex;
      var timeKnown = hourIndex !== null && hourIndex >= 0 && hourIndex <= 11;
      var gender = input.gender === 'M' ? 'M' : 'F';
      var themeKey = input.theme || '2027';

      var solar, lunar;
      if (cal === 'lunar') {
        if (!isRealDate(y, m, d)) errors.push('날짜를 다시 확인해 주세요.');
        var conv = errors.length ? { ok: false, error: '' } : lunarToSolar(y, m, d, isLeap);
        if (!conv.ok) {
          errors.push(conv.error || '음력 날짜를 변환하지 못했어요.');
        } else {
          solar = conv.solar;
          lunar = { y: y, m: m, d: d, isLeap: isLeap };
        }
      } else {
        if (!isRealDate(y, m, d)) errors.push('날짜를 다시 확인해 주세요. (예: 1995.05.14)');
        if (!errors.length) {
          solar = { y: y, m: m, d: d };
          var c2 = solarToLunar(y, m, d);
          if (c2.ok) lunar = c2.lunar; else errors.push(c2.error);
        }
      }
      if (errors.length) return { ok: false, errors: errors };

      var hourForSaju = timeKnown ? hourIndex * 2 : 12;   // 모름 → 정오(오시) 가정
      var timeIndex = timeKnown ? hourIndex : 6;           // 모름 → 오시로 명반 산출
      if (!timeKnown) warnings.push('태어난 시간을 모르면 시주와 명궁 배치가 달라질 수 있어요. 정오(오시) 기준으로 참고 산출했어요.');

      var saju = null, ziwei = null;
      try { saju = computeSaju(solar, hourForSaju, timeKnown, gender); }
      catch (e) { errors.push('사주 계산 중 문제가 생겼어요: ' + (e && e.message ? e.message : e)); }

      try { ziwei = computeZiwei(solar, timeIndex, gender); }
      catch (e) { errors.push('자미두수 계산 중 문제가 생겼어요: ' + (e && e.message ? e.message : e)); }

      if (errors.length) return { ok: false, errors: errors };

      var lunarText = '음력 ' + lunar.y + '년 ' + (lunar.isLeap ? '윤' : '') + lunar.m + '월 ' + lunar.d + '일';
      var solarText = '양력 ' + solar.y + '년 ' + solar.m + '월 ' + solar.d + '일';

      return {
        ok: true, errors: [], warnings: warnings,
        input: {
          name: (input.name || '').trim(),
          gender: gender, genderLabel: gender === 'F' ? '여성' : '남성',
          cal: cal, calLabel: cal === 'lunar' ? '음력' : '양력', isLeap: isLeap,
          hourIndex: hourIndex, timeKnown: timeKnown,
          hourName: timeKnown ? (root.MYUNGI_DATA ? root.MYUNGI_DATA.HOURS[hourIndex].name : '') : '모름',
          theme: themeKey
        },
        solar: solar, lunar: lunar, lunarText: lunarText, solarText: solarText,
        saju: saju, ziwei: ziwei
      };
    }

    return {
      version: '1.0.0',
      sipsin: sipsin,
      isRealDate: isRealDate,
      leapMonthOf: leapMonthOf,
      lunarToSolar: lunarToSolar,
      solarToLunar: solarToLunar,
      compute: compute
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = build;
  } else {
    root.SajuEngine = build(
      { Solar: root.Solar, Lunar: root.Lunar, LunarYear: root.LunarYear },
      { astro: root.iztro && root.iztro.astro }
    );
  }
})(typeof window !== 'undefined' ? window : globalThis);
