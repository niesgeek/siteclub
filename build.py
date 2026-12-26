#!/usr/bin/env python3
"""Generate the static site from data/*.json into the repo root.

Usage: python3 build.py
The generated HTML is committed so the repo can be deployed as-is
(Cloudflare Pages / GitHub Pages, no build command). Re-run after
editing data/*.json.
"""
import json, os, html, shutil
from xml.sax.saxutils import escape as xesc

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, 'data')

def load(name):
    with open(os.path.join(DATA, name), encoding='utf-8') as f:
        return json.load(f)

works = load('works.json')
creators = load('creators.json')
magazine = load('magazine.json')
collections = load('collections.json')
pages = load('pages.json')
meta = load('meta.json')
editorial_data = load('editorial.json')
work_guides = load('work-guides.json')
creator_details = load('creator-details.json')
by_id = {w['id']: w for w in works}
creator_by_id = {c['id']: c for c in creators}
TYPES = [('personal', '个人主页'), ('blog', '博客与文字'), ('game', '网页小游戏'),
         ('tool', '实用工具'), ('interactive', '互动与艺术'), ('knowledge', '知识与图解')]
TYPE_LABEL = dict(TYPES)

def e(s):
    return html.escape(str(s if s is not None else ''), quote=True)

LOGO = ('<svg viewBox="0 0 48 44" width="40" height="37" aria-hidden="true">'
        '<circle fill="#ffbc38" cx="34" cy="11" r="8"/>'
        '<path fill="#1e885a" d="M2 33 17 8q2-3 5 0l14 22-6 5-10-14L10 37q-3 4-7 1t-1-5"/>'
        '<path fill="#0b6048" d="M9 38c8-14 18-22 32-18Q27 22 22 40Z"/>'
        '<path fill="#83b83a" d="M25 40q5-15 18-17l4 10q2 7-5 7Z"/></svg>')

NAV = [('/', '发现'), ('/explore/works/', '作品库'), ('/explore/magazine/', '杂志'),
       ('/explore/submit/', '提交作品')]
MOBILE_NAV = [('/', '发现'), ('/explore/works/', '作品库'), ('/explore/roam/', '任意门'),
              ('/explore/magazine/', '杂志'), ('/explore/saved/', '收藏')]

def header(current=''):
    nav = ''.join(
        f'<a href="{u}"{" aria-current=\"page\"" if u == current else ""}'
        f'{" class=\"submit\"" if u == "/explore/submit/" else ""}>{t}</a>' for u, t in NAV)
    mobile = ''.join(
        f'<a href="{u}"{" aria-current=\"page\"" if u == current else ""}>{t}</a>' for u, t in MOBILE_NAV)
    return f'''<a class="skip" href="#main">跳到主要内容</a>
<header class="masthead"><div class="masthead-inner">
<a class="wordmark" href="/">{LOGO}<strong>旷野</strong><span>Wilderness</span></a>
<nav class="main-nav" aria-label="主导航">{nav}</nav>
<div class="masthead-right">
<a class="tutorial" href="/explore/make/">试着做个网站</a>
<a class="dalan-pill" href="/explore/dalan/"><img src="https://www.wsite.club/explore/assets/dalan/crystal.webp" alt=""><span>达兰远征</span></a>
<a class="icon-btn saved-link" href="/explore/saved/"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v17l-6-4-6 4z"/></svg><span>收藏</span></a>
<div class="appearance">
<button class="icon-btn appearance-toggle" data-appearance-toggle aria-haspopup="true" aria-label="外观" title="外观"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg></button>
<div class="appearance-panel">
<h3>配色</h3><div class="palette-options">
<button class="palette-option" data-appearance="palette:meadow"><span class="palette-swatch sw-meadow" aria-hidden="true"></span><span>原野绿</span></button>
<button class="palette-option" data-appearance="palette:terracotta"><span class="palette-swatch sw-paper" aria-hidden="true"></span><span>暖纸与陶红</span></button>
<button class="palette-option" data-appearance="palette:ochre"><span class="palette-swatch sw-ochre" aria-hidden="true"></span><span>浅灰与赭黄</span></button></div>
<h3>明暗</h3><div class="theme-options">
<button data-appearance="theme:auto">跟随系统</button>
<button data-appearance="theme:light">浅色</button>
<button data-appearance="theme:dark">深色</button></div>
<div class="field-motion">
<button type="button" role="switch" aria-checked="true" aria-label="页面动效" data-motion-switch><span>页面动效</span><i aria-hidden="true"></i></button>
<small data-motion-note hidden>已跟随系统减少动态效果</small>
</div>
</div></div>
<a class="icon-btn gh-link" href="https://github.com/wsite-club" target="_blank" rel="noopener" aria-label="GitHub" title="GitHub"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 1.6a10.6 10.6 0 0 0-3.36 20.66c.53.1.72-.23.72-.51v-2c-2.96.64-3.58-1.25-3.58-1.25-.49-1.22-1.19-1.55-1.19-1.55-.96-.66.08-.65.08-.65 1.07.08 1.63 1.1 1.63 1.1.95 1.63 2.49 1.16 3.1.9.09-.69.37-1.16.68-1.43-2.36-.27-4.85-1.18-4.85-5.24 0-1.16.42-2.1 1.1-2.85-.12-.27-.48-1.35.1-2.8 0 0 .9-.28 2.92 1.09a10.4 10.4 0 0 1 5.32 0c2.03-1.37 2.92-1.09 2.92-1.09.58 1.45.22 2.53.11 2.8.68.75 1.1 1.69 1.1 2.85 0 4.07-2.49 4.97-4.85 5.23.38.33.72.97.72 1.96v2.93c0 .28.19.61.73.51A10.6 10.6 0 0 0 12 1.6Z"/></svg></a>
<a class="login-pill" href="/explore/account/" data-account-label>登录 / 注册</a>
</div></div></header>
<nav class="mobile-nav" aria-label="移动导航">{mobile}</nav>'''

def footer():
    return f'''<footer>
<div class="footer-grid">
<div><a class="wordmark" href="/">{LOGO}<strong>旷野</strong><span>Wilderness</span></a>
<p>让互联网的每个小角落，<br>都有被发现的可能。</p>
<ul><li>联系邮箱 <a href="mailto:reply@wsite.club">reply@wsite.club</a></li>
<li>B 站 <a href="https://space.bilibili.com/495814929" target="_blank" rel="noopener">旷野-Wilderness</a></li></ul></div>
<div><h3>从这里出发</h3><ul>
<li><a href="/explore/works/">浏览作品</a></li>
<li><a href="/explore/roam/">随机漫游</a></li>
<li><a href="/explore/collections/">阅读专题</a></li>
<li><a href="/explore/magazine/">旷野周刊</a></li>
<li><a href="/explore/make/">试着做个网站</a></li></ul></div>
<div><h3>一起把路修出来</h3><ul>
<li><a href="/explore/submit/">提交 / 推荐作品</a></li>
<li><a href="/explore/status/">查询进度</a></li>
<li><a href="/explore/feedback/">纠错 · 认领 · 下架</a></li>
<li><a href="https://github.com/wsite-club" target="_blank" rel="noopener">GitHub 组织</a></li>
<li><a href="/explore/feedback/?kind=site">网站反馈</a></li></ul></div>
<div><h3>关于旷野</h3><ul>
<li><a href="/explore/about/">我们为什么做这个</a></li>
<li><a href="/explore/guidelines/">收录与推荐原则</a></li>
<li><a href="/explore/privacy/">隐私与使用说明</a></li>
<li><a href="/explore/feed.xml">RSS 订阅</a></li>
<li><a href="/explore/support/">加个鸡腿</a></li></ul></div>
</div>
<div class="footer-bottom">© 2026 旷野 · 为独立创作留一片生长的地方。{len(works)} 件公开作品 · 静态复刻版，数据快照 {meta['snapshotDate']}</div>
</footer>'''

def page(title, body, current='', page_id='', description=''):
    desc = description or '发现独立创作者的网站：个人主页、博客、小游戏、实用工具与互动艺术。让互联网的每个小角落，都有被发现的可能。'
    return f'''<!DOCTYPE html>
<html lang="zh-CN" data-palette="meadow" data-theme="light" data-motion="on">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f6f5ef"><title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">
<link rel="alternate" type="application/rss+xml" title="旷野周刊" href="/explore/magazine/feed.xml">
<link rel="alternate" type="application/rss+xml" title="旷野的新发现" href="/explore/feed.xml">
</head>
<body data-page="{page_id}">
{header(current)}
<main id="main">{body}</main>
{footer()}
<script src="/assets/app.js" defer></script>
</body></html>'''

def write(path, content):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, 'w', encoding='utf-8') as f:
        f.write(content)

def access_notes(w):
    notes = ''.join(
        f'<span data-state="{e(w["access"][k]["state"])}">{e(w["access"][k]["label"])}</span>'
        for k in ('network', 'mobile', 'login', 'chinese') if k in w.get('access', {}))
    return f'<div class="access-notes">{notes}</div>'

def cover(w, cls='cover'):
    inner = (f'<img src="{e(w["cover"])}" alt="{e(w["coverAlt"] or w["title"])}" loading="lazy">'
             if w.get('cover') else '<span class="cover-fallback">✦</span>')
    return f'<a class="{cls}" href="/explore/works/{w["id"]}/">{inner}</a>'

def light_btn(w):
    return (f'<button type="button" class="mini-btn" data-action="light" data-id="{w["id"]}" '
            f'data-base="{w["lights"]}" aria-pressed="false" title="点亮作品">✦ <span data-count>{w["lights"]}</span></button>')

def save_btn(w):
    return (f'<button type="button" class="mini-btn" data-action="save" data-id="{w["id"]}" '
            f'aria-pressed="false"><span data-label>收藏</span></button>')

def card_actions(w, label=None):
    return (f'<div class="card-actions"><a class="outbound" href="{e(w["url"])}" target="_blank" '
            f'rel="noopener noreferrer">{e(label or w.get("outboundLabel") or "打开原站")} ↗</a>'
            f'{light_btn(w)}{save_btn(w)}</div>')

def editorial(w):
    # 原站 Ur(): title=override||title; intro=note(url match)||guide.lead||override.intro||intro;
    # action=guide.action(有 guide.url 时)||override.action||guide.action||打开原站
    ov = editorial_data['overrides'].get(w['id'], {})
    note = editorial_data['notes'].get(w['id'], {})
    guide = w.get('guide') or {}
    intro = (note.get('note') if note.get('url') == w.get('url') else None) \
        or guide.get('lead') or ov.get('intro') or w['intro']
    action = (guide.get('action') if guide.get('url') else None) \
        or ov.get('action') or guide.get('action') or w.get('outboundLabel') or '打开原站'
    return ov.get('title') or w['title'], intro, action

def work_card(w):
    date = w['addedAt'][5:].replace('-', ' 月 ') + ' 日' if w.get('addedAt') else ''
    return f'''<li class="work-card">{cover(w)}
<div class="card-body">
<p class="card-topline"><span class="card-kind">{e(w['typeLabel'])}</span>
<a class="card-creator" href="/explore/creators/{w['creatorId']}/">{e(w['creatorName'])}</a></p>
<h3><a href="/explore/works/{w['id']}/">{e(w['title'])}</a></h3>
<p class="card-intro">{e(w['intro'])}</p>
{access_notes(w)}
<div class="card-activity"><span>{e(date)}收录</span><span>{w['views']} 次浏览</span></div>
{card_actions(w)}
</div></li>'''

def feature_card(w, lead=False):
    title, intro, action = editorial(w)
    return f'''<article class="feature-card{' feature-lead' if lead else ''}" data-work="{w['id']}">{cover(w)}
<div class="feature-copy">
<p class="card-topline"><span class="card-kind">{e(w['typeLabel'])}</span>
<a class="card-creator" href="/explore/creators/{w['creatorId']}/">{e(w['creatorName'])}</a></p>
<h3><a href="/explore/works/{w['id']}/">{e(title)}</a></h3>
<p class="card-intro">{e(intro)}</p>
{access_notes(w)}
{card_actions(w, action)}
</div></article>'''

def blocks_html(blocks, skip_first_h1=True):
    out, skipped = [], False
    for b in blocks:
        tag = b['tag']
        if tag == 'h1' and skip_first_h1 and not skipped:
            skipped = True
            continue
        if tag == 'img':
            out.append(f'<img src="{e(b["src"])}" alt="{e(b.get("alt", ""))}" loading="lazy">')
            continue
        text = b.get('text', '')
        if not text:
            continue
        if tag in ('h1', 'h2', 'h3', 'h4'):
            out.append(f'<{tag}>{e(text)}</{tag}>')
        elif tag == 'li':
            out.append(f'<li>{e(text)}</li>')
        else:
            out.append(f'<p>{e(text)}</p>')
        if b.get('workId') and b['workId'] in by_id:
            w = by_id[b['workId']]
            out.append(f'<div class="work-ref"><span><b>{e(w["title"])}</b> · {e(w["creatorName"])}</span>'
                       f'<a class="text-link" href="/explore/works/{w["id"]}/">作品档案 →</a></div>')
    return '\n'.join(out)

# ---------------- home ----------------
def build_home():
    home_works = [by_id[i] for i in meta['homeOrder'] if i in by_id]
    featured, more = home_works[:3], home_works[3:9]
    type_icons = {
        'personal': '<svg aria-hidden="true" viewBox="0 0 48 48" width="42" height="42" stroke="#263e35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path fill="#ffefcc" d="M9 20 24 8l15 12v20H9Z"></path><path fill="#ee835c" d="M4 20 22 5q2-2 4 0l18 15-4 4L24 11 8 24Z"></path><path fill="#74b596" d="M19 40V30a5 5 0 0 1 10 0v10Z"></path><path fill="#ffcc62" d="M3 40q-1-9 4-9t5 4q6-1 5 5Zm30 0q-2-6 4-6 5-8 8 1v5Z"></path><path d="M22 20h4"></path> </svg>',
        'blog': '<svg aria-hidden="true" viewBox="0 0 48 48" width="42" height="42" stroke="#263e35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(-9 22 23)"><rect x="9" y="5" width="28" height="37" rx="4" fill="#7bbfde"></rect><path fill="#fff8df" d="M13 36h24v6H13q-6-3 0-6Z"></path><path d="M15 5v30M21 13h10M21 18h6"></path></g><path d="m29 31 9-18 5 3-10 18-6 4Z" fill="#ffd36c"></path><path d="m29 31 4 3m3-17 5 3"></path> </svg>',
        'game': '<svg aria-hidden="true" viewBox="0 0 48 48" width="42" height="42" stroke="#263e35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(-9 24 24)"><path fill="#b0a2ed" d="M24 14c6 0 13-6 17 3 3 7 7 22 1 22-4 1-9-6-12-7H18c-3 1-8 8-12 7-6 0-2-15 1-22 4-9 11-3 17-3Z"></path><path d="M10 23h10m-5-5v10" stroke-width="3.5"></path><circle cx="30" cy="24" r="2.4" fill="#fffbf0"></circle><circle cx="36" cy="20" r="2.4" fill="#ffb357"></circle></g></svg>',
        'tool': '<svg aria-hidden="true" viewBox="0 0 48 48" width="42" height="42" stroke="#263e35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 17V9q0-3 3-3h10q3 0 3 3v8" fill="none" stroke-width="3"></path><rect x="4" y="14" width="40" height="26" rx="5" fill="#ffc15b"></rect><path d="M4 24q19 6 40 0" fill="none"></path><rect x="11" y="23" width="5" height="9" rx="1.5" fill="#fff"></rect><rect x="32" y="23" width="5" height="9" rx="1.5" fill="#fff"></rect></svg>',
        'interactive': '<svg aria-hidden="true" viewBox="0 0 48 48" width="42" height="42" stroke="#263e35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path fill="#ffddad" d="M24 42C6 42-2 24 10 11 22-1 44 7 43 23c-1 10-11 3-15 8-3 4 5 11-4 11Z"></path><circle fill="#e8725d" cx="25" cy="14" r="3.2"></circle><circle fill="#f9bd33" cx="15" cy="19" r="3.2"></circle><circle fill="#80c19d" cx="15" cy="30" r="3.2"></circle><circle fill="#8ea6f0" cx="35" cy="19" r="3.2"></circle><path fill="#7bacd4" d="M42 24c6 1-4 11-7 13l-3-3Z"></path><path fill="#e77670" d="M35 37q-1 6-8 6 0-8 5-9Z"></path></svg>',
        'knowledge': '<svg aria-hidden="true" viewBox="0 0 48 48" width="42" height="42" stroke="#263e35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(-25 24 24)"><circle cx="24" cy="24" r="15.5" fill="#73cdbd"></circle><path d="M10 18q8 4 28 0M12 33q12 4 24 0" fill="none" opacity=".5"></path><path fill="#ffe48c" d="M9 20C-4 21 0 30 24 30s28-9 15-10q7 5-15 5T9 20Z"></path></g><path d="M39 3v7m-3.5-3.5h7M5 11v4m-2-2h4"></path></svg>',
    }
    type_chips = ''.join(
        f'<a class="type-entry" href="/explore/works/?type={t}" aria-label="{label}">{type_icons[t]}<span>{label}</span></a>'
        for t, label in TYPES)
    latest = magazine[-1]
    topics = ''.join(
        f'<li><a href="/explore/collections/{c["slug"]}/"><b>{e(c["title"])}</b></a>'
        f'<p>{e(next((b["text"] for b in c["blocks"] if b["tag"] == "p"), ""))}</p></li>'
        for c in collections[:2])
    body = f'''
<section class="hero">
<canvas class="hero-scene" data-hero-scene aria-hidden="true"></canvas>
<button class="field-kite" type="button" data-kite aria-label="放风筝。拖动调整位置，轻点或按回车让它乘风飞起">
<span aria-hidden="true"><svg viewBox="0 0 44 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M42 14Q29 1 3 11m5-7L2 11l8 3"/></svg>拖动风筝</span></button>
<button class="field-gust" type="button" data-gust aria-label="吹来一阵风">
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 8h7a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h8a3 3 0 1 1-3 3"/></svg><span>起风</span></button>
<svg class="hero-bank" viewBox="0 0 1440 50" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 8Q180 37 372 22T740 29C960 63 1108 -3 1278 17Q1370 33 1440 12V50H0Z"/></svg>
<div class="wrap">
<h1 aria-label="给互联网留一片旷野"><span>给互联网</span>留一片<span class="field-hand">旷野<svg viewBox="0 0 238 120" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
    <g fill="currentColor" transform="rotate(-5 119 60)">
      <path d="M9 20 Q15 20 21 25 L17 76 Q15 90 11 90 Q5 86 6 76 L9 33 7 22Z"></path>
      <path d="M13 24 Q26 21 36 18 Q42 16 48 23 L40 73 37 77 37 80 31 85 28 78 35 27 14 33Z"></path>
      <path d="M14 48 29 43 37 47 27 52 15 54ZM12 71 Q22 67 36 67 L35 74 13 79Z"></path>
      <path d="M71 7 Q82 6 90 17 L89 25 82 28 Q78 20 69 10Z"></path>
      <path d="M52 38 Q72 33 99 27 L107 29 113 34 Q95 36 86 40 L85 39 55 46Z"></path>
      <path d="M52 34 66 40 Q60 80 38 100 L21 110 34 94 32 95 Q50 74 52 34Z"></path>
      <path d="M59 57 Q50 95 20 111 Q52 91 62 56Z"></path>
      <path d="M134 18 144 23 140 63 136 68 131 60Z"></path>
      <path d="M135 21 Q157 14 173 14 L180 19 174 44 168 60 163 58 168 23 138 30Z"></path>
      <path d="M136 39 164 33 166 38 140 45ZM136 56 Q159 49 173 50 L169 55 137 62Z"></path>
      <path d="M151 23 160 24 Q158 62 150 85 L144 87Z"></path>
      <path d="M127 73 Q156 62 172 65 L168 69 133 78Z"></path>
      <path d="M112 91 Q150 80 176 75 L170 80 173 80 Q150 87 121 100 L113 97Z"></path>
      <path d="M180 23 Q200 17 215 15 L223 20 207 34 199 39 194 36 207 24 184 30Z"></path>
      <path d="M184 34 Q204 37 202 48 L196 51 183 38Z"></path>
      <path d="M173 54 Q207 44 228 43 L236 50 215 64 209 65 220 52 197 55 177 62Z"></path>
      <path d="M192 54 Q205 54 204 64 L200 92 Q197 106 189 111 L183 108 169 91 186 96 Q191 86 192 54Z"></path>
    </g>
  </svg></span></h1>
<p class="hero-sub">旷野收录个人博客、独立游戏、创意网页，还有那些纯粹为了好玩做出来的奇怪小工具。</p>
<div class="field-discover">
<form class="searchbar" action="/explore/works/" method="get" role="search">
<label class="field"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
<input type="search" name="q" placeholder="搜索作品、作者或网址" maxlength="160"></label>
<button class="search-submit" type="submit">搜索</button>
</form>
<a class="roam-entry" href="/explore/roam/"><svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(-13 12 12)"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1M12 12h.1M16 16h.1M16 8h.1M8 16h.1" stroke-width="2.8"/></g></svg>互联网任意门</a>
</div>
<nav class="type-chips" aria-label="按作品类型浏览"><svg class="field-trail" viewBox="0 0 1200 60" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M100 40 Q195 -3 300 22 T500 40 T700 21 T900 40 Q1008 63 1100 20" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 7" stroke-linecap="round"/></svg>{type_chips}</nav>
</div></section>
<section class="block"><div class="wrap">
<div class="section-line"><h2>编辑推荐</h2>
<span><button class="btn ghost" data-shuffle>换一组</button>
<a class="text-link" href="/explore/works/?filters=1">浏览全部作品 →</a></span></div>
<div class="showcase" data-showcase>
{''.join(feature_card(w, i == 0) for i, w in enumerate(featured))}
</div>
<div class="tracks-banner">
<div><span class="kicker" style="color:inherit">投稿计划</span>
<h2>旷野寻踪</h2><p>寻找 100 个稀奇古怪的野生网站</p></div>
<div class="spacer"></div>
<div><p>已收录 <b>14 / 100</b></p><div class="meter"><i style="width:14%"></i></div></div>
<a class="btn lime" href="/explore/activities/wilderness-tracks/">查看活动</a>
</div>
</div></section>
<section class="block"><div class="wrap"><div class="home-grid">
<div>
<div class="section-line"><h2>更多推荐</h2>
<a class="text-link" href="/explore/works/?network=direct&mobile=yes&login=no">更多可直接体验的作品 →</a></div>
<ul class="work-grid">{''.join(work_card(w) for w in more)}</ul>
</div>
<aside class="reading-col">
<div class="side-card"><span class="kicker">旷野周刊 · 第 {latest['issue']:03d} 期</span>
<h3><a href="/explore/magazine/{latest['slug']}/">{e(latest['title'])}</a></h3>
<p>{e(next((b['text'] for b in latest['blocks'] if b['tag'] == 'p' and len(b['text']) > 10), '')[:90])}</p>
<a class="text-link" href="/explore/magazine/{latest['slug']}/">读这一期 →</a></div>
<div class="rank-links">
<a href="/explore/rankings/">每周点亮榜<small>最近 7 天</small></a>
<a href="/explore/rankings/?period=all">总点亮榜<small>累计点亮</small></a>
</div>
<div class="side-card"><span class="kicker">专题</span>
<p>围绕一个问题，跟着几件作品读下去。</p>
<ul class="topic-list">{topics}</ul>
<a class="text-link" href="/explore/collections/">查看全部专题 →</a></div>
</aside>
</div></div></section>'''
    write('index.html', page('旷野·Wilderness · 独立互联网的发现入口', body, current='/', page_id='home'))

# ---------------- works ----------------
def build_works():
    type_opts = '<option value="">全部类型</option>' + ''.join(
        f'<option value="{t}">{label}</option>' for t, label in TYPES)
    body = f'''
<div class="wrap">
<div class="page-head"><span class="kicker">作品库</span><h1>作品库</h1>
<p><a class="text-link" href="/explore/creators/">找作者</a> ·
<a class="text-link" href="/explore/work-history/">作品库历史</a></p></div>
<form class="query-box" data-works-form>
<div class="query-row"><label class="field">
<input type="search" name="q" placeholder="搜索作品、作者、关键词或网址" maxlength="160"></label>
<button class="btn" type="submit">查找作品</button></div>
<div class="filter-row">
<div class="checks" role="group" aria-label="访问条件">
<label><input type="checkbox" name="network">无需 VPN</label>
<label><input type="checkbox" name="mobile">手机友好</label>
<label><input type="checkbox" name="login">免登录</label>
<label><input type="checkbox" name="chinese">支持中文</label></div>
<label>作品类型<select name="type">{type_opts}</select></label>
<label>语言<select name="lang"><option value="">全部语言</option>
<option value="zh">中文</option><option value="en">英文</option><option value="ja">日文</option>
<option value="pt">葡萄牙文</option><option value="multi">多语言</option></select></label>
<label>此刻心情<select name="mood"><option value="">随便逛逛</option>
<option value="relax">放空两分钟</option><option value="play">玩一小会</option>
<option value="learn">长点知识</option><option value="read">读点好文</option>
<option value="inspire">找点灵感</option><option value="solve">解决小事</option></select></label>
</div></form>
<nav class="sort-tabs" aria-label="作品排序">
<button data-sort="diverse" aria-pressed="true">多样发现</button>
<button data-sort="rank" aria-pressed="false">综合排序</button>
<button data-sort="new" aria-pressed="false">最近收录</button>
<button data-sort="title" aria-pressed="false">名称排序</button></nav>
<div class="section-line"><h2 data-result-count>… 件作品</h2>
<span><a class="chip" href="/explore/works/?lit=1">✦ 已点亮</a>
<a class="chip" href="/explore/works/?new=1">近 7 天新收录</a>
<a class="text-link" href="/explore/works/?filters=1">清除筛选</a></span></div>
<ul class="work-grid" data-works-grid></ul>
<nav class="pagination" data-pagination aria-label="分页"></nav>
</div>'''
    write('explore/works/index.html', page('作品库 · 旷野·Wilderness', body,
          current='/explore/works/', page_id='works'))

def build_work_details():
    for idx, w in enumerate(works):
        creator = creator_by_id.get(w['creatorId'], {})
        related = [x for x in works if x['id'] != w['id'] and
                   (x['creatorId'] == w['creatorId'] or x['type'] == w['type'])][:3]
        guide_html = ''
        for sec in work_guides.get(w['id'], []):
            paras = ''.join(f'<p>{e(t)}</p>' for t in sec['paras'])
            items = ('<ul>' + ''.join(f'<li>{e(t)}</li>' for t in sec['items']) + '</ul>') if sec['items'] else ''
            guide_html += f'<section class="wd-guide"><h2>{e(sec["title"])}</h2>{paras}{items}</section>'
        lang = {'zh': '中文', 'en': '英文', 'ja': '日文', 'pt': '葡萄牙文', 'multi': '多语言'}.get(w.get('language'), w.get('language', ''))
        cover_html = (f'<img src="{e(w["cover"])}" alt="{e(w["coverAlt"] or w["title"])}">'
                      if w.get('cover') else '<span class="cover-fallback" style="aspect-ratio:16/9">✦</span>')
        body = f'''
<div class="wrap">
<nav class="breadcrumb"><a href="/">发现</a> / <a href="/explore/works/">作品库</a> / {e(w['title'])}</nav>
<div class="detail-grid">
<div><div class="detail-cover">{cover_html}</div>
{guide_html}
<section class="block"><div class="section-line"><h2>相关作品</h2></div>
<ul class="work-grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">
{''.join(work_card(x) for x in related)}</ul></section>
</div>
<aside class="detail-side">
<p class="card-topline"><span class="card-kind">{e(w['typeLabel'])}</span>
<a class="card-creator" href="/explore/creators/{w['creatorId']}/">{e(w['creatorName'])}</a></p>
<h1>{e(w['fullTitle'] or w['title'])}</h1>
<p>{e(w['description'] or w['intro'])}</p>
{access_notes(w)}
<div class="detail-actions">
<a class="btn" href="{e(w['url'])}" target="_blank" rel="noopener noreferrer">{e(w.get('outboundLabel') or '打开原站')} ↗</a>
{light_btn(w)}{save_btn(w)}
<button type="button" class="mini-btn" data-action="share" data-id="{w['id']}">分享</button>
</div>
<table class="meta-table">
<tr><th>创作者</th><td><a class="text-link" href="/explore/creators/{w['creatorId']}/">{e(w['creatorName'])}</a></td></tr>
<tr><th>类型</th><td>{e(w['typeLabel'])}</td></tr>
<tr><th>收录日期</th><td>{e(w['addedAt'])}</td></tr>
<tr><th>浏览</th><td>{w['views']} 次</td></tr>
<tr><th>点亮</th><td>{w['lights']} 次</td></tr>
<tr><th>语言</th><td>{e(lang)}</td></tr>
<tr><th>原站</th><td><a class="text-link" href="{e(w['url'])}" target="_blank" rel="noopener noreferrer">{e(w['url'])}</a></td></tr>
</table>
<div class="side-card"><span class="kicker">创作者</span>
<h3><a href="/explore/creators/{w['creatorId']}/">{e(w['creatorName'])}</a></h3>
<p>{len(creator.get('workIds', []))} 件作品收录在旷野</p>
<a class="text-link" href="/explore/creators/{w['creatorId']}/">看作者主页 →</a></div>
<p style="margin-top:18px"><a class="text-link" href="/explore/feedback/?kind=work">介绍有误或链接失效？反馈一下</a></p>
</aside></div></div>'''
        write(f'explore/works/{w["id"]}/index.html',
              page(f'{w["title"]} · 旷野', body, current='/explore/works/',
                   page_id='work', description=w['intro']))

# ---------------- creators ----------------
def build_creators():
    featured = [c for c in creators if len(c['workIds']) >= 3][:3]
    feat_html = ''.join(
        f'<div class="side-card"><div class="avatar">{e(c["name"].lstrip("@")[:1].upper())}</div>'
        f'<h3><a href="/explore/creators/{c["id"]}/">{e(c["name"])}</a></h3>'
        f'<p>{len(c["workIds"])} 件作品</p><ul class="topic-list">' +
        ''.join(f'<li><a href="/explore/works/{wid}/">{e(by_id[wid]["title"])}</a></li>'
                for wid in c['workIds'][:3] if wid in by_id) + '</ul></div>'
        for c in featured)
    body = f'''
<div class="wrap">
<div class="page-head"><span class="kicker">创作者</span><h1>创作者</h1>
<p><a class="text-link" href="/explore/works/">按作品找</a> · 按作者找</p></div>
<form class="query-box" data-creators-form><div class="query-row">
<label class="field"><input type="search" name="q" placeholder="搜索作者或作品名"></label>
<button class="btn" type="submit">查找作者</button></div></form>
<div class="section-line"><h2>从这几位逛起</h2></div>
<div class="issue-cards">{feat_html}</div>
<div class="section-line" style="margin-top:36px"><h2>全部作者</h2><span data-result-count></span></div>
<ul class="creator-grid" data-creators-grid></ul>
<nav class="pagination" data-pagination aria-label="分页"></nav>
</div>'''
    write('explore/creators/index.html', page('创作者 · 旷野·Wilderness', body,
          current='/explore/works/', page_id='creators'))
    for c in creators:
        cworks = [by_id[i] for i in c['workIds'] if i in by_id]
        d = creator_details.get(c['id'], {})
        feat_ids = [i for i in d.get('featured', []) if i in by_id]
        feat = [by_id[i] for i in feat_ids]
        rest = [w for w in cworks if w['id'] not in feat_ids]
        def creator_card(w):
            return work_card(w).replace('</li>',
                f'<p class="guide-link"><a class="text-link" href="/explore/works/{w["id"]}/">查看导览</a></p></li>')
        badges = ''
        if d.get('badge'):
            badges += f'<p class="creator-badge">{e(d["badge"])}</p>'
        if d.get('claim'):
            badges += f'<span class="claim-badge">{e(d["claim"])}</span>'
        bio_html = f'<p class="creator-bio">{e(d["bio"])}</p>' if d.get('bio') else ''
        url_html = (f'<p><a class="btn ghost" href="{e(c["url"])}" target="_blank" '
                    f'rel="noopener noreferrer">访问作者原站 ↗</a></p>') if c.get('url') else ''
        groups = ''
        if feat:
            groups += (f'<section class="block"><div class="section-line"><h2>从这两件开始</h2>'
                       f'<span>收录 {len(cworks)} 件</span></div>'
                       f'<ul class="work-grid">{"".join(creator_card(w) for w in feat)}</ul></section>')
        if rest:
            title = '其他收录' if feat else '收录作品'
            groups += (f'<section class="block"><div class="section-line"><h2>{title}</h2></div>'
                       f'<ul class="work-grid">{"".join(creator_card(w) for w in rest)}</ul></section>')
        source_html = ''
        if d.get('source'):
            source_html = (f'<div class="creator-source"><h2>资料来源与纠错</h2><p>{e(d["source"])}</p>'
                           f'<p><a class="text-link" href="/explore/feedback/?kind=creator">提交资料纠错</a></p></div>')
        body = f'''
<div class="wrap">
<nav class="breadcrumb"><a href="/">发现</a> / <a href="/explore/creators/">创作者</a> / {e(c['name'])}</nav>
<div class="page-head creator-head">{badges}
<div class="avatar">{e(c['name'].lstrip('@')[:1].upper())}</div>
<h1>{e(c['name'])}</h1>{bio_html}{url_html}<p>{len(cworks)} 件作品收录在旷野</p></div>
{groups}{source_html}
</div>'''
        write(f'explore/creators/{c["id"]}/index.html',
              page(f'{c["name"]} · 旷野创作者', body, current='/explore/works/', page_id='creator'))

# ---------------- magazine & collections ----------------
MAG_COVERS = {
    'weekly-006': ('https://www.wsite.club/explore/assets/work-covers/go-for-launch.jpg', '第一视角的发射台在舷窗外，座舱面板亮起，距离发射还有倒计时。'),
    'weekly-005': ('https://www.wsite.club/explore/assets/work-covers/saltline.jpg', 'Saltline 试玩画面，雨中的集装箱港口和游戏界面'),
    'weekly-004': ('https://www.wsite.club/explore/assets/uploads/947ac45ba95428c36b08d937f94bad39ec34bcb6eb9ed83ed8f8eb9034f9ce3d.jpg', 'PlayByFingering 的《小星星》十二孔陶笛指法谱'),
    'weekly-003': ('https://www.wsite.club/explore/assets/uploads/17b8a26e62066517cae3e79eab8f293af368c119389f8f3cd0fb33b2395f34b1.jpg', '《淮海路上寻镜处》中的上海黄陂南路街景'),
    'weekly-002': ('https://www.wsite.club/explore/assets/work-covers/maggie-garden.jpg', ''),
    'weekly-001': ('https://www.wsite.club/explore/assets/discover-deep-sea.jpg', 'The Deep Sea 的白鲸、鱼和深度刻度'),
}

def mag_summary(m):
    ps = [b['text'] for b in m['blocks'] if b['tag'] == 'p' and b.get('text')]
    return ps[1] if len(ps) > 1 else (ps[0] if ps else '')

def build_magazine():
    latest = magazine[-1]
    cover_img = next((b for b in latest['blocks'] if b['tag'] == 'img'), None)
    contents = ''.join(
        f'<li><a href="/explore/magazine/{latest["slug"]}/">{e(b["text"])}</a></li>'
        for b in latest['blocks'] if b['tag'] == 'h2')
    recent = ''.join(
        f'<li><a href="/explore/magazine/{m["slug"]}/"><span><small>第 {m["issue"]:03d} 期</small>{e(m["title"])}</span></a></li>'
        for m in reversed(magazine[-3:-1]))
    years = sorted({m['date'][:4] for m in magazine}, reverse=True)
    year_opts = ''.join(f'<option value="{y}">{y} 年</option>' for y in years)
    shelf = ''
    for m in reversed(magazine[:-1]):
        src, alt = MAG_COVERS.get(m['slug'], ('', ''))
        img = f'<img class="weekly-cover-thumb" src="{e(src)}" alt="{e(alt)}" loading="lazy">' if src else ''
        shelf += (f'<article class="weekly-shelf-item" data-issue-card data-year="{e(m["date"][:4])}">'
                  f'<a href="/explore/magazine/{m["slug"]}/" class="mag-cover-link">{img}<h3>{e(m["title"])}</h3></a>'
                  f'<p>第 {m["issue"]:03d} 期 · {e(m["date"])}</p></article>')
    body = f'''
<section class="weekly-archive wrap">
<header class="weekly-archive-title">
<div><p class="weekly-archive-frequency">每周日发刊</p><h1>旷野周刊</h1></div>
<a class="text-link weekly-archive-feed" href="/explore/magazine/feed.xml">订阅周刊 RSS <span aria-hidden="true">↗</span></a>
</header>
<article class="weekly-archive-cover">
<figure class="weekly-archive-cover-photo">
<img src="{e(cover_img['src']) if cover_img else ''}" alt="{e(cover_img.get('alt','')) if cover_img else ''}" fetchpriority="high">
<figcaption>《蒙多大菜刀》B 站实机</figcaption>
</figure>
<div class="weekly-archive-cover-copy">
<p class="weekly-archive-cover-date">第 {latest['issue']:03d} 期 <span aria-hidden="true">·</span> <time datetime="{e(latest['date'].replace('/', '-'))}">{e(latest['date'])}</time></p>
<h2>{e(latest['title'])}</h2>
<p class="weekly-archive-cover-summary">{e(mag_summary(latest))}</p>
<a href="/explore/magazine/{latest['slug']}/" class="weekly-archive-cover-action">读这一期 <span aria-hidden="true">↗</span></a>
</div>
</article>
<div class="weekly-archive-overview">
<nav class="weekly-archive-contents" aria-label="本期目录">
<h3>本期目录</h3>
<ul>{contents}</ul>
</nav>
<section class="weekly-archive-recent" aria-label="往期">
<header><h3>往期</h3><a class="text-link" href="#weekly-archive-list">全部期刊 <span aria-hidden="true">↓</span></a></header>
<ul>{recent}</ul>
</section>
</div>
<section class="weekly-archive-list" id="weekly-archive-list">
<h2>全部往期</h2>
<form class="mag-filters" data-magazine-form>
<label><span class="sr-only">搜索期号或主题</span><input type="search" name="q" maxlength="160" placeholder="搜索期号、主题…"></label>
<label><span class="sr-only">年份</span><select name="year"><option value="">全部年份</option>{year_opts}</select></label>
<button class="btn ghost" type="submit">查找</button>
</form>
<div class="mag-issue-grid">{shelf}</div>
<p class="empty" data-magazine-empty hidden>没有找到这一期，换个关键词试试。</p>
</section>
</section>'''
    write('explore/magazine/index.html', page('旷野周刊 · 旷野杂志', body,
          current='/explore/magazine/', page_id='magazine'))
    for i, m in enumerate(magazine):
        prev = magazine[i - 1] if i > 0 else None
        nxt = magazine[i + 1] if i + 1 < len(magazine) else None
        nav = '<nav class="issue-nav">'
        nav += (f'<a class="btn ghost" href="/explore/magazine/{prev["slug"]}/">← 第 {prev["issue"]:03d} 期</a>'
                if prev else '<span></span>')
        nav += (f'<a class="btn ghost" href="/explore/magazine/{nxt["slug"]}/">第 {nxt["issue"]:03d} 期 →</a>'
                if nxt else '<span></span>')
        nav += '</nav>'
        body = f'''
<article class="article">
<nav class="breadcrumb"><a href="/explore/magazine/">← 旷野周刊</a></nav>
<span class="kicker">第 {m['issue']:03d} 期 · {e(m['date'])}</span>
<h1>{e(m['title'])}</h1>
<p><button class="mini-btn" data-action="save-issue" data-id="{m['slug']}" aria-pressed="false">收藏本期</button>
<button class="mini-btn" data-action="share" data-id="{m['slug']}">分享本期 ↗</button></p>
{blocks_html(m['blocks'])}
{nav}
</article>'''
        write(f'explore/magazine/{m["slug"]}/index.html',
              page(f'{m["title"]} · 旷野周刊', body, current='/explore/magazine/', page_id='issue'))

def build_collections():
    cards = ''.join(
        f'<a class="issue-card" href="/explore/collections/{c["slug"]}/">'
        f'<span class="kicker">{len(c["workIds"])} 站</span><h3>{e(c["title"])}</h3>'
        f'<p>{e(next((b["text"] for b in c["blocks"] if b["tag"] == "p"), "")[:90])}</p></a>'
        for c in collections)
    body = f'''
<div class="wrap">
<div class="page-head"><span class="kicker">旷野专题</span><h1>旷野专题</h1>
<p>每篇围绕一个问题，带你顺着几件作品逛下去。到原站动手试一试，再看看它们之间的联系。</p></div>
<section class="block"><div class="issue-cards">{cards}</div></section>
</div>'''
    write('explore/collections/index.html', page('旷野专题 · Wilderness', body, page_id='collections'))
    for c in collections:
        cworks = [by_id[i] for i in c['workIds'] if i in by_id]
        others = ''.join(
            f'<li><a href="/explore/collections/{o["slug"]}/"><b>{e(o["title"])}</b></a></li>'
            for o in collections if o['slug'] != c['slug'])
        body = f'''
<article class="article">
<nav class="breadcrumb"><a href="/explore/collections/">全部专题</a></nav>
<span class="kicker">旷野专题 · {len(cworks)} 站</span>
<h1>{e(c['title'])}</h1>
{blocks_html(c['blocks'])}
</article>
<div class="wrap"><section class="block">
<div class="section-line"><h2>这篇专题里的作品</h2></div>
<ul class="work-grid">{''.join(work_card(w) for w in cworks)}</ul>
<div class="side-card" style="margin-top:28px"><h3>阅读其他专题</h3>
<ul class="topic-list">{others}</ul></div>
</section></div>'''
        write(f'explore/collections/{c["slug"]}/index.html',
              page(f'{c["title"]} · 旷野专题', body, page_id='collection'))

# ---------------- roam / rankings / saved ----------------
def build_misc():
    portal = """<!DOCTYPE html>
<html lang="zh-CN" data-theme="light"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>互联网任意门 · 旷野</title>
<meta name="description" content="点一下，去一个你平时不会遇到的独立网站。">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">
<script>try{var t=localStorage.getItem('siteclub:theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
</head><body data-page="roam">
<main class="portal-page" data-portal data-mode="random">
<canvas class="portal-field" aria-hidden="true"></canvas>
<a href="/" class="portal-brand" aria-label="返回旷野首页"><b>旷野</b><span>Wilderness</span><small>首页 ↗</small></a>
<div class="portal-heading"><h1 class="portal-title">互联网任意门</h1>
<nav class="roam-mode-links" aria-label="切换漫游模式">
<a href="/explore/roam/" aria-current="page">随机漫游</a>
<a href="/explore/roam/?mood=relax">心情漫游</a></nav></div>
<div class="portal-center"><button type="button" class="portal-orb" data-open-door>
<span class="portal-orb-label"><span class="portal-arrow" aria-hidden="true">↗</span><span>打开任意门</span></span></button></div>
<div class="portal-bottom">
<fieldset class="portal-moods" data-portal-moods hidden>
<legend>选个心情</legend>
<label><input type="radio" name="mood" value="relax" checked>放空</label>
<label><input type="radio" name="mood" value="play">玩一会</label>
<label><input type="radio" name="mood" value="learn">长知识</label>
<label><input type="radio" name="mood" value="read">读好文</label>
<label><input type="radio" name="mood" value="inspire">找灵感</label>
<label><input type="radio" name="mood" value="solve">解决小事</label>
</fieldset>
<p class="portal-status" data-portal-status role="status">国内直连 · 手机可用 · 无需登录</p>
<noscript>启用 JavaScript 后可以打开任意门。</noscript>
<p class="roam-extension-link"><a href="/explore/roam/extension/">Chrome 扩展试用版</a></p>
</div></main>
<script src="/assets/app.js" defer></script>
</body></html>"""
    write('explore/roam/index.html', portal)
    write('explore/roam/extension/index.html', page('Chrome 扩展试用版 · 互联网任意门',
          '<div class="wrap"><div class="page-head"><span class="kicker">互联网任意门</span>'
          '<h1>Chrome 扩展试用版</h1><p>扩展还在试用阶段，暂时没有公开下载。'
          '先在网页版<a class="text-link" href="/explore/roam/">打开任意门</a>逛逛吧。</p></div></div>',
          page_id='roam-extension'))

    def rank_rows(ids):
        rows = []
        for i, wid in enumerate(ids, 1):
            w = by_id.get(wid)
            if not w:
                continue
            img = f'<img src="{e(w["cover"])}" alt="" loading="lazy">' if w.get('cover') else ''
            rows.append(f'''<li class="rank-row"><span class="rank-no">{i:02d}</span>{img}
<div><h3><a href="/explore/works/{w['id']}/">{e(w['title'])}</a></h3>
<p class="card-intro">{e(w['typeLabel'])} · {e(w['creatorName'])}</p>{access_notes(w)}</div>
<span class="rank-lights">✦ {w['lights']} 次点亮</span>
<a class="text-link" href="{e(w['url'])}" target="_blank" rel="noopener noreferrer">{e(w.get('outboundLabel') or '打开原站')} ↗</a>
{light_btn(w)}</li>''')
        return ''.join(rows)
    body = f'''
<div class="wrap">
<div class="page-head"><span class="kicker">点亮榜</span><h1>每周点亮榜</h1>
<p>最近 7 天被点亮最多的作品。</p></div>
<nav class="sort-tabs">
<button data-rank-tab="weekly" aria-pressed="true">每周榜</button>
<button data-rank-tab="all" aria-pressed="false">总榜</button></nav>
<ol class="rank-list" data-rank-panel="weekly">{rank_rows(meta['rankWeekly'])}</ol>
<ol class="rank-list" data-rank-panel="all" hidden>{rank_rows(meta['rankAll'])}</ol>
</div>'''
    write('explore/rankings/index.html', page('每周点亮榜 · 旷野·Wilderness', body, page_id='rankings'))

    body = '''
<div class="wrap">
<div class="page-head"><span class="kicker">收藏夹</span><h1>收藏夹</h1>
<p data-saved-count></p></div>
<section class="block"><ul class="work-grid" data-saved-grid></ul></section>
</div>'''
    write('explore/saved/index.html', page('收藏夹 · 旷野·Wilderness', body,
          current='/explore/saved/', page_id='saved'))

# ---------------- account / submit / feedback / status ----------------
def build_forms():
    body = '''
<div class="wrap">
<div class="page-head"><span class="kicker">漫游者账号</span><h1>我的旷野</h1>
<p>登录后在不同设备查看收藏，关注感兴趣的主题，参与点亮和评论。</p></div>
<div class="form-grid">
<div>
<div class="side-card" data-profile hidden style="margin-bottom:20px"></div>
<div class="form-card">
<div class="tabs" role="tablist">
<button data-account-tab="login" aria-selected="true">登录</button>
<button data-account-tab="register" aria-selected="false">注册</button>
<button data-account-tab="reset" aria-selected="false">找回密码</button></div>
<form data-login-form data-account-panel="login">
<div class="field-row"><label>用户名或邮箱</label><input type="text" name="account" required></div>
<div class="field-row"><label>密码</label><input type="password" name="password" required></div>
<button class="btn" type="submit">进入旷野</button></form>
<form data-register-form data-account-panel="register" hidden>
<div class="field-row"><label>用户名</label><input type="text" name="name" required></div>
<div class="field-row"><label>邮箱</label><input type="email" name="email" required>
<small>邮箱只用于验证账号归属，不会公开显示。</small></div>
<div class="field-row"><label>密码</label><input type="password" name="password" required>
<small>至少 10 个字符。</small></div>
<button class="btn" type="submit">完成注册</button></form>
<form data-reset-form data-account-panel="reset" hidden>
<div class="field-row"><label>已验证邮箱</label><input type="email" name="email" required></div>
<div class="field-row"><label>新密码</label><input type="password" name="password" required>
<small>至少 10 个字符。</small></div>
<button class="btn" type="submit">重置密码并登录</button></form>
<p><small>静态复刻版：账号只保存在这台设备的浏览器里，不会上传。</small></p>
</div></div>
<aside class="side-card"><h3>所有人先从漫游开始</h3>
<p>你可以点亮作品、写下评论、关注类型或标签，建立自己的云端收藏夹。注册需要验证邮箱，用来阻挡批量账号和恶意刷票。</p>
<p>未来如果你持续参与、提交内容稳定被采纳，并保持良好记录，可以申请成为守望者。</p></aside>
</div></div>'''
    write('explore/account/index.html', page('我的旷野 · 旷野·Wilderness', body, page_id='account'))

    type_opts = '<option value="">请选择</option>' + ''.join(
        f'<option value="{t}">{label}</option>' for t, label in TYPES)
    body = f'''
<div class="wrap">
<div class="page-head"><span class="kicker">作品投稿</span><h1>推荐一件作品</h1>
<p>自己创作的，或偶然发现的，都可以推荐。不收取收录费，不因使用 AI 或没有独立域名而拒绝。</p></div>
<div class="form-grid">
<form class="form-card" data-submit-form>
<div class="stepper"><span data-step-dot="1" class="on">1 一个入口</span>
<span data-step-dot="2">2 一点介绍</span><span data-step-dot="3">3 检查提交</span></div>
<div data-step="1">
<div class="field-row"><label>作品网址 *</label><input type="url" name="url" placeholder="https://…" required></div>
<div class="field-row"><label>作品名称 *</label><input type="text" name="title" required></div>
<div class="field-row"><label>它更像哪一类？</label><select name="type">{type_opts}</select></div>
<div class="field-row"><label>你与作品的关系</label>
<select name="relation"><option>我推荐别人的作品</option><option>我的作品 / 我代表的团队</option></select></div>
<div class="field-row"><label>创作者 / 团队</label><input type="text" name="creator"></div>
<button class="btn" type="button" data-next>继续</button></div>
<div data-step="2" hidden>
<div class="field-row"><label>为什么值得别人发现？用自己的话介绍它</label>
<textarea name="intro" rows="6" maxlength="800" placeholder="20–800 字"></textarea></div>
<div class="field-row"><label>页面语言</label><select name="lang">
<option value="zh">中文</option><option value="en">英文</option><option value="ja">日文</option>
<option value="pt">葡萄牙文</option><option value="multi">多语言</option></select></div>
<div class="field-row"><label>AI 参与情况（不影响收录资格）</label><select name="ai">
<option>不说明</option><option>使用了 AI 辅助</option><option>主要由 AI 协作实现</option><option>未使用 AI</option></select></div>
<div class="field-row"><label>补充说明（可选，500 字以内）</label>
<textarea name="extra" rows="3" maxlength="500"></textarea></div>
<button class="btn ghost" type="button" data-prev>上一步</button>
<button class="btn" type="button" data-next>检查一下</button></div>
<div data-step="3" hidden>
<div data-submit-summary class="notice"></div>
<label style="display:flex;gap:8px;align-items:start;margin:14px 0">
<input type="checkbox" name="agree">
<span>我确认这是可公开访问的作品，介绍真实，并同意<a class="text-link" href="/explore/guidelines/">收录原则</a>及<a class="text-link" href="/explore/privacy/">隐私说明</a>。投稿不代表立即收录。</span></label>
<button class="btn ghost" type="button" data-prev>上一步</button>
<button class="btn" type="submit">提交给编辑</button>
<p><small>提交后会生成私密回执，可查询进度或撤回待审核投稿。静态复刻版只保存在本地。</small></p></div>
</form>
<aside>
<div class="side-card"><h3>形式不限，认真创造就很好</h3>
<p>个人主页、博客、工具、游戏和互动实验，都有自己的位置。模板不是问题，空洞和搬运才是。</p></div>
<div class="side-card" style="margin-top:16px"><h3>有真实内容</h3>
<p>可以体验、阅读或使用，不只是一页“即将上线”。</p>
<h3>尊重原作者</h3><p>不要求独立域名，也不要求开源。需要有自己的贡献，不收钓鱼、侵权搬运和批量空壳。</p>
<h3>先审核，再相遇</h3><p>投稿进入非公开队列。我们会检查内容、归属和访问条件。</p>
<p><a class="text-link" href="/explore/guidelines/">阅读完整收录原则</a></p></div>
<div class="side-card" style="margin-top:16px"><h3>已经投过了？</h3>
<p><a class="text-link" href="/explore/status/">查处理进度 →</a></p></div>
</aside></div></div>'''
    write('explore/submit/index.html', page('提交作品 · 旷野·Wilderness', body,
          current='/explore/submit/', page_id='submit'))

    body = '''
<div class="wrap">
<div class="page-head"><span class="kicker">反馈与认领</span><h1>让这里的每一条路，更可靠一点</h1>
<p>介绍有误、链接失效、作品认领或申请下架，都可以在这里提出。不会将反馈自动公开。</p></div>
<div class="form-grid">
<form class="form-card" data-feedback-form>
<div class="field-row"><label>反馈类型</label><select name="kind">
<option value="site">网站反馈</option><option value="work">作品介绍有误</option>
<option value="link">链接失效</option><option value="claim">作品认领</option>
<option value="remove">申请下架</option></select></div>
<div class="field-row"><label>相关网址</label><input type="url" name="url" placeholder="https://…"></div>
<div class="field-row"><label>详细说明</label><textarea name="detail" rows="6" required></textarea></div>
<div class="field-row"><label>联系邮箱（可选）</label><input type="email" name="email"></div>
<button class="btn" type="submit">提交反馈</button>
<p><small>静态复刻版：反馈只保存在本地浏览器，并生成回执码。</small></p>
</form>
<aside class="side-card"><h3>提交前请注意</h3>
<p>认领作品时，请准备能证明作者身份的公开说明链接。申请下架时，请说明你与作品的关系。</p></aside>
</div></div>'''
    write('explore/feedback/index.html', page('反馈与认领 · 旷野·Wilderness', body, page_id='feedback'))

    body = '''
<div class="wrap">
<div class="page-head"><span class="kicker">处理进度</span><h1>你的请求，走到哪一站了？</h1>
<p>输入提交后获得的回执码。回执码不会放进网址，也不需要提供邮箱或身份证明。</p></div>
<div class="form-grid">
<form class="form-card" data-status-form>
<div class="field-row"><label>回执码</label><input type="text" name="code" placeholder="WS-XXXXXX" required></div>
<button class="btn" type="submit">查询进度</button>
<div data-status-result></div>
</form>
<aside class="side-card"><h3>还没有回执码？</h3>
<p><a class="text-link" href="/explore/submit/">提交 / 推荐作品 →</a></p></aside>
</div></div>'''
    write('explore/status/index.html', page('处理进度 · 旷野·Wilderness', body, page_id='status'))

# ---------------- content pages ----------------
def content_page(name, path, title, page_id='', extra=''):
    pg = pages[name]
    h1 = next((b['text'] for b in pg['blocks'] if b['tag'] == 'h1'), title)
    body = f'''
<article class="article"><h1>{e(h1)}</h1>
{blocks_html(pg['blocks'])}
{extra}
</article>'''
    write(path, page(title, body, page_id=page_id or name))

def build_content():
    content_page('about', 'explore/about/index.html', '关于 · 旷野')
    content_page('guidelines', 'explore/guidelines/index.html', '收录原则 · 旷野')
    content_page('privacy', 'explore/privacy/index.html', '隐私说明 · 旷野')
    content_page('support', 'explore/support/index.html', '加个鸡腿 · 旷野',
                 extra='<div class="notice">静态复刻版未包含原站的赞赏二维码。</div>')
    content_page('work-history', 'explore/work-history/index.html', '作品库历史 · 旷野')
    # make
    extra = '''
<div class="issue-cards" style="margin:26px 0">
<div class="issue-card"><span class="kicker">1 · 还没有网页</span><h3>从零做网页</h3><p>先选工具，再做第一个网页。</p></div>
<div class="issue-card"><span class="kicker">2 · 已经有 HTML</span><h3>修改已有网页</h3><p>选中要改的地方，预览和核对变化。</p></div>
<div class="issue-card"><span class="kicker">3 · 网页已经做好</span><h3>发布到网上</h3><p>拿到朋友也能打开的网址。可以部署到 Cloudflare Pages 或 GitHub Pages。</p></div>
</div>
<p>做好了？<a class="text-link" href="/explore/submit/">把作品提交到旷野 →</a></p>'''
    content_page('make', 'explore/make/index.html', '试着做个网站 · 旷野', extra=extra)
    # activity
    recent = sorted(works, key=lambda w: w['addedAt'], reverse=True)[:14]
    extra = ('<h2>已收录网站</h2><ul class="work-grid" style="grid-template-columns:1fr">'
             + ''.join(work_card(w) for w in recent) + '</ul>'
             '<p style="margin-top:20px"><a class="btn" href="/explore/submit/">推荐网站</a></p>')
    content_page('activity', 'explore/activities/wilderness-tracks/index.html',
                 '旷野寻踪投稿计划 · 旷野', page_id='activity', extra=extra)
    # dalan index + episodes
    eps = ''.join(
        f'<a class="issue-card" href="/explore/dalan/{i:02d}/"><span class="kicker">开发手记 · 第 {i:02d} 篇</span>'
        f'<h3>{e(pages[f"dalan-{i:02d}"]["title"].split(" · ")[0])}</h3></a>'
        for i in range(1, 7))
    extra = (f'<h2>开发手记</h2><div class="issue-cards">{eps}</div>'
             '<p style="margin-top:20px"><a class="text-link" href="/explore/dalan/devlog/">B 站开发日志 →</a></p>')
    content_page('dalan', 'explore/dalan/index.html', '达兰远征 · 开发手记 · 旷野',
                 page_id='dalan', extra=extra)
    for i in range(1, 7):
        content_page(f'dalan-{i:02d}', f'explore/dalan/{i:02d}/index.html',
                     pages[f'dalan-{i:02d}']['title'], page_id='dalan-episode')
    content_page('dalan-devlog', 'explore/dalan/devlog/index.html',
                 'B 站开发日志 · 达兰远征 · 旷野', page_id='dalan-devlog')

# ---------------- feeds / sitemap / 404 ----------------
def build_feeds():
    items = ''.join(
        f'<item><title>{xesc(w["title"])}</title>'
        f'<link>https://www.wsite.club/explore/works/{w["id"]}/</link>'
        f'<guid>https://www.wsite.club/explore/works/{w["id"]}/</guid>'
        f'<description>{xesc(w["intro"])}</description>'
        f'<pubDate>{w["addedAt"]}T00:00:00Z</pubDate></item>'
        for w in sorted(works, key=lambda x: x['addedAt'], reverse=True)[:50])
    write('explore/feed.xml',
          f'<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>'
          f'<title>旷野的新发现</title><link>https://www.wsite.club/</link>'
          f'<description>独立互联网的发现入口</description>{items}</channel></rss>')
    items = ''.join(
        f'<item><title>{xesc(m["title"])}</title>'
        f'<link>https://www.wsite.club/explore/magazine/{m["slug"]}/</link>'
        f'<guid>https://www.wsite.club/explore/magazine/{m["slug"]}/</guid></item>'
        for m in reversed(magazine))
    write('explore/magazine/feed.xml',
          f'<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>'
          f'<title>旷野周刊</title><link>https://www.wsite.club/explore/magazine/</link>'
          f'<description>每周日发刊</description>{items}</channel></rss>')
    urls = ['/', '/explore/works/', '/explore/creators/', '/explore/magazine/',
            '/explore/collections/', '/explore/roam/', '/explore/rankings/',
            '/explore/activities/wilderness-tracks/', '/explore/make/', '/explore/about/',
            '/explore/dalan/']
    urls += [f'/explore/works/{w["id"]}/' for w in works]
    urls += [f'/explore/creators/{c["id"]}/' for c in creators]
    urls += [f'/explore/magazine/{m["slug"]}/' for m in magazine]
    urls += [f'/explore/collections/{c["slug"]}/' for c in collections]
    write('sitemap.xml',
          '<?xml version="1.0" encoding="UTF-8"?>'
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          ''.join(f'<url><loc>https://www.wsite.club{u}</loc></url>' for u in urls) +
          '</urlset>')
    write('robots.txt', 'User-agent: *\nDisallow: /explore/api/\nSitemap: /sitemap.xml\n')
    body = '''
<div class="wrap"><div class="page-head" style="text-align:center;padding:90px 0">
<span class="kicker">404</span><h1>这片旷野还没有路</h1>
<p style="margin:0 auto 24px">你找的页面不存在，或者已经搬走了。</p>
<a class="btn" href="/">回发现页</a> <a class="btn ghost" href="/explore/roam/">推开任意门</a>
</div></div>'''
    write('404.html', page('页面不存在 · 旷野', body, page_id='404'))

def main():
    build_home()
    build_works()
    build_work_details()
    build_creators()
    build_magazine()
    build_collections()
    build_misc()
    build_forms()
    build_content()
    build_feeds()
    count = sum(len(files) for _, _, files in os.walk(ROOT))
    print(f'generated site in {ROOT}: {count} files, {len(works)} works, {len(creators)} creators')

if __name__ == '__main__':
    main()
