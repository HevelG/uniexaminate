import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

const LEGACY_SCRIPT_TOKEN_RE =
    /([A-Za-z0-9)\]])\^\(([^()\n]{1,18})\)|([A-Za-z0-9)\]])\^([+-]?\d{1,4}[+-]?)|(?<![A-Za-z0-9_])([A-Z][A-Za-z]?|v)_(grafito|diamante|int|[A-Z][A-Za-z0-9°]*|°[CFK]|\d{1,3})\b/g;

const INLINE_MARKUP_RE = /<(u|em)>(.*?)<\/\1>/gi;

const isMathContentCandidate = (inner) =>
    Boolean(inner) &&
    /[a-zA-Z\\^{}=<>+\-*/()_α-ωΑ-Ω]/.test(inner) &&
    !/^\d[\d,.]*$/.test(inner);

const findUnescapedDelim = (text, delim, startPos, stopAtNewline = false) => {
    for (let i = startPos; i <= text.length - delim.length; i += 1) {
        if (stopAtNewline && text[i] === '\n') {
            return -1;
        }
        if (text[i] === '\\') {
            i += 1;
            continue;
        }
        if (text.startsWith(delim, i)) {
            return i;
        }
    }
    return -1;
};

/**
 * Splits mixed prose + LaTeX into typed segments (`text` or `math`), guarding against dollar currency values.
 */
const splitMathSegments = (rawText) => {
    const text = String(rawText ?? '');
    if (!text) return [];

    const hasMathMarkers = text.includes('$') || text.includes('\\(') || text.includes('\\[');
    if (!hasMathMarkers) {
        return [{ type: 'text', value: text }];
    }

    const segments = [];
    let buffer = '';
    let i = 0;

    const flushBuffer = () => {
        if (buffer) {
            segments.push({ type: 'text', value: buffer });
            buffer = '';
        }
    };

    while (i < text.length) {
        if (text[i] === '\\' && text[i + 1] === '$') {
            buffer += '$';
            i += 2;
            continue;
        }

        if (text.startsWith('$$', i)) {
            const closeIdx = findUnescapedDelim(text, '$$', i + 2, false);
            if (closeIdx !== -1) {
                const expr = text.slice(i + 2, closeIdx).trim();
                if (expr) {
                    flushBuffer();
                    segments.push({ type: 'math', value: expr, displayMode: true });
                    i = closeIdx + 2;
                    continue;
                }
            }
        }

        if (text.startsWith('\\[', i)) {
            const closeIdx = findUnescapedDelim(text, '\\]', i + 2, false);
            if (closeIdx !== -1) {
                const expr = text.slice(i + 2, closeIdx).trim();
                if (expr) {
                    flushBuffer();
                    segments.push({ type: 'math', value: expr, displayMode: true });
                    i = closeIdx + 2;
                    continue;
                }
            }
        }

        if (text.startsWith('\\(', i)) {
            const closeIdx = findUnescapedDelim(text, '\\)', i + 2, false);
            if (closeIdx !== -1) {
                const expr = text.slice(i + 2, closeIdx).trim();
                if (expr) {
                    flushBuffer();
                    segments.push({ type: 'math', value: expr, displayMode: false });
                    i = closeIdx + 2;
                    continue;
                }
            }
        }

        if (text[i] === '$' && text[i + 1] !== '$' && !/\s/.test(text[i + 1] || '')) {
            const closeIdx = findUnescapedDelim(text, '$', i + 1, true);
            if (closeIdx !== -1 && closeIdx > i + 1) {
                const rawInner = text.slice(i + 1, closeIdx);
                const prevChar = rawInner[rawInner.length - 1];
                const afterChar = text[closeIdx + 1] || '';
                if (!/\s/.test(prevChar) && !/\d/.test(afterChar) && isMathContentCandidate(rawInner.trim())) {
                    flushBuffer();
                    segments.push({ type: 'math', value: rawInner.trim(), displayMode: false });
                    i = closeIdx + 1;
                    continue;
                }
            }
        }

        buffer += text[i];
        i += 1;
    }

    flushBuffer();
    return segments;
};

/**
 * Formats explicit notation like K_A, T_°C, X^(D), 10^(–7.5) cleanly while preserving fill-in-the-blank underscores.
 */
const renderPlainTextScriptsOnly = (text, allowLegacySubSup, keyPrefix) => {
    if (!allowLegacySubSup || (!text.includes('_') && !text.includes('^'))) {
        return text;
    }

    const parts = [];
    let lastIndex = 0;
    LEGACY_SCRIPT_TOKEN_RE.lastIndex = 0;

    let match;
    let tokenIdx = 0;
    while ((match = LEGACY_SCRIPT_TOKEN_RE.exec(text)) !== null) {
        if (match.index > lastIndex) {
            parts.push(text.slice(lastIndex, match.index));
        }

        if (match[1] !== undefined) {
            parts.push(
                <React.Fragment key={`${keyPrefix}-sup-${tokenIdx}`}>
                    {match[1]}
                    <sup className="exam-rich__script">{match[2]}</sup>
                </React.Fragment>
            );
        } else if (match[3] !== undefined) {
            parts.push(
                <React.Fragment key={`${keyPrefix}-csup-${tokenIdx}`}>
                    {match[3]}
                    <sup className="exam-rich__script">{match[4]}</sup>
                </React.Fragment>
            );
        } else if (match[5] !== undefined) {
            parts.push(
                <React.Fragment key={`${keyPrefix}-sub-${tokenIdx}`}>
                    {match[5]}
                    <sub className="exam-rich__script">{match[6]}</sub>
                </React.Fragment>
            );
        }

        tokenIdx += 1;
        lastIndex = match.index + match[0].length;
    }

    if (parts.length === 0) return text;
    if (lastIndex < text.length) {
        parts.push(text.slice(lastIndex));
    }
    return parts;
};

/**
 * Renders safe inline markup (<u>underline</u> and <em>italics</em>) plus legacy super/subscripts.
 */
const renderPlainTextWithScripts = (text, allowLegacySubSup, keyPrefix) => {
    if (!text.includes('<')) {
        return renderPlainTextScriptsOnly(text, allowLegacySubSup, keyPrefix);
    }

    const parts = [];
    let lastIndex = 0;
    INLINE_MARKUP_RE.lastIndex = 0;

    let match;
    let tagIdx = 0;
    while ((match = INLINE_MARKUP_RE.exec(text)) !== null) {
        if (match.index > lastIndex) {
            parts.push(
                <React.Fragment key={`${keyPrefix}-t-${tagIdx}`}>
                    {renderPlainTextScriptsOnly(text.slice(lastIndex, match.index), allowLegacySubSup, `${keyPrefix}-t-${tagIdx}`)}
                </React.Fragment>
            );
        }

        const TagName = match[1].toLowerCase() === 'u' ? 'u' : 'em';
        parts.push(
            <TagName
                key={`${keyPrefix}-m-${tagIdx}`}
                className={TagName === 'u' ? 'underline underline-offset-4 decoration-2' : 'italic'}
            >
                {renderPlainTextScriptsOnly(match[2], allowLegacySubSup, `${keyPrefix}-m-${tagIdx}`)}
            </TagName>
        );

        tagIdx += 1;
        lastIndex = match.index + match[0].length;
    }

    if (parts.length === 0) {
        return renderPlainTextScriptsOnly(text, allowLegacySubSup, keyPrefix);
    }
    if (lastIndex < text.length) {
        parts.push(
            <React.Fragment key={`${keyPrefix}-tail`}>
                {renderPlainTextScriptsOnly(text.slice(lastIndex), allowLegacySubSup, `${keyPrefix}-tail`)}
            </React.Fragment>
        );
    }
    return parts;
};

const renderMathToHtml = (expr, displayMode) =>
    katex.renderToString(expr, {
        displayMode,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
    });

const ExamRichContent = ({ text, subjectId = '', className = '' }) => {
    const allowLegacySubSup = String(subjectId || '').trim().toLowerCase() !== 'espanol';

    const nodes = useMemo(() => {
        const segments = splitMathSegments(text);
        if (segments.length === 0) return null;

        return segments.map((seg, idx) => {
            if (seg.type === 'math') {
                const html = renderMathToHtml(seg.value, seg.displayMode);
                return (
                    <span
                        key={`math-${idx}`}
                        className={`exam-rich__math ${seg.displayMode ? 'is-display' : 'is-inline'}`}
                        dangerouslySetInnerHTML={{ __html: html }}
                    />
                );
            }
            return (
                <React.Fragment key={`txt-${idx}`}>
                    {renderPlainTextWithScripts(seg.value, allowLegacySubSup, `s${idx}`)}
                </React.Fragment>
            );
        });
    }, [text, allowLegacySubSup]);

    if (!text) return null;
    if (className) {
        return <span className={className}>{nodes}</span>;
    }
    return <>{nodes}</>;
};

export default ExamRichContent;
