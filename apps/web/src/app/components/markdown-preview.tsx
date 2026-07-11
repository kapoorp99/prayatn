import React from 'react';
import { Box } from '@mui/material';

interface MarkdownPreviewProps {
  markdown: string;
}

export function MarkdownPreview({ markdown }: MarkdownPreviewProps) {
  const renderMarkdown = (text: string) => {
    if (!text) return null;

    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];
    let inList = false;
    let listItems: React.ReactNode[] = [];

    const flushList = (key: number) => {
      if (listItems.length > 0) {
        elements.push(
          <ul key={`list-${key}`} style={{ margin: '8px 0 16px 20px', paddingLeft: 0 }}>
            {listItems}
          </ul>
        );
        listItems = [];
      }
      inList = false;
    };

    lines.forEach((line, index) => {
      const trimmed = line.trim();

      // Headers
      if (trimmed.startsWith('# ')) {
        flushList(index);
        elements.push(
          <h1 key={index} style={{ fontSize: '1.6rem', fontWeight: 800, margin: '20px 0 10px', color: '#1a1a1a' }}>
            {parseInline(trimmed.slice(2))}
          </h1>
        );
      } else if (trimmed.startsWith('## ')) {
        flushList(index);
        elements.push(
          <h2 key={index} style={{ fontSize: '1.35rem', fontWeight: 700, margin: '18px 0 8px', color: '#2a2a2a' }}>
            {parseInline(trimmed.slice(3))}
          </h2>
        );
      } else if (trimmed.startsWith('### ')) {
        flushList(index);
        elements.push(
          <h3 key={index} style={{ fontSize: '1.15rem', fontWeight: 700, margin: '16px 0 6px', color: '#333333' }}>
            {parseInline(trimmed.slice(4))}
          </h3>
        );
      } else if (trimmed === '---' || trimmed === '***') {
        flushList(index);
        elements.push(
          <hr key={index} style={{ margin: '20px 0', border: 'none', borderTop: '1px solid #e0e0e0' }} />
        );
      } else if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
        inList = true;
        listItems.push(
          <li key={index} style={{ marginBottom: '6px', lineHeight: 1.5 }}>
            {parseInline(trimmed.slice(2))}
          </li>
        );
      } else {
        if (inList) {
          flushList(index);
        }
        if (trimmed === '') {
          elements.push(<Box key={index} sx={{ height: '8px' }} />);
        } else {
          elements.push(
            <p key={index} style={{ margin: '0 0 10px', lineHeight: 1.6 }}>
              {parseInline(line)}
            </p>
          );
        }
      }
    });

    if (inList) {
      flushList(lines.length);
    }

    return elements;
  };

  const parseInline = (text: string) => {
    // Matches **bold**, *italic*, and `code`
    const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={i}>{part.slice(1, -1)}</em>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={i}
            style={{
              backgroundColor: '#f5f5f5',
              padding: '2px 6px',
              borderRadius: '4px',
              fontFamily: 'monospace',
              fontSize: '0.85em',
            }}
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  };

  return (
    <Box
      sx={{
        color: 'text.primary',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        '& p': { mb: 1.5 },
      }}
    >
      {renderMarkdown(markdown)}
    </Box>
  );
}
