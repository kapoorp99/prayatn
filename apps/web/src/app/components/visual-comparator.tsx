import { Box, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';

interface VisualComparatorProps {
  textA: string;
  textB: string;
  labelA?: string;
  labelB?: string;
}

interface DiffLine {
  type: 'added' | 'removed' | 'unchanged';
  value: string;
  lineA?: number;
  lineB?: number;
}

export function computeDiff(textA: string, textB: string): DiffLine[] {
  const linesA = (textA || '').split('\n');
  const linesB = (textB || '').split('\n');

  const dp: number[][] = Array(linesA.length + 1)
    .fill(0)
    .map(() => Array(linesB.length + 1).fill(0));

  for (let i = 1; i <= linesA.length; i++) {
    for (let j = 1; j <= linesB.length; j++) {
      if (linesA[i - 1] === linesB[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const diff: DiffLine[] = [];
  let i = linesA.length;
  let j = linesB.length;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && linesA[i - 1] === linesB[j - 1]) {
      diff.unshift({ type: 'unchanged', value: linesA[i - 1], lineA: i, lineB: j });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      diff.unshift({ type: 'added', value: linesB[j - 1], lineB: j });
      j--;
    } else {
      diff.unshift({ type: 'removed', value: linesA[i - 1], lineA: i });
      i--;
    }
  }

  return diff;
}

export function VisualComparator({ textA, textB, labelA = 'Version A', labelB = 'Version B' }: VisualComparatorProps) {
  const [tab, setTab] = useState(0);
  const diff = computeDiff(textA, textB);

  const renderUnified = () => {
    return (
      <Paper variant="outlined" sx={{ overflow: 'auto', maxHeight: 450, borderRadius: 2, bgcolor: '#fafafa' }}>
        <Box sx={{ fontFamily: 'monospace', fontSize: '0.825rem', minWidth: 600 }}>
          {diff.map((line, idx) => {
            let bgColor = 'transparent';
            let color = 'inherit';
            let prefix = ' ';
            if (line.type === 'added') {
              bgColor = '#e8f5e9';
              color = '#2e7d32';
              prefix = '+';
            } else if (line.type === 'removed') {
              bgColor = '#ffebee';
              color = '#c62828';
              prefix = '-';
            }

            return (
              <Box
                key={idx}
                sx={{
                  display: 'flex',
                  py: 0.25,
                  px: 2,
                  bgcolor: bgColor,
                  color: color,
                  borderBottom: '1px solid rgba(0,0,0,0.02)',
                  whiteSpace: 'pre-wrap',
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    width: 45,
                    textAlign: 'right',
                    mr: 2,
                    opacity: 0.5,
                    fontFamily: 'monospace',
                    userSelect: 'none',
                  }}
                >
                  {line.lineA || ''}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    width: 45,
                    textAlign: 'right',
                    mr: 2,
                    opacity: 0.5,
                    fontFamily: 'monospace',
                    userSelect: 'none',
                  }}
                >
                  {line.lineB || ''}
                </Typography>
                <Box sx={{ mr: 1.5, fontWeight: 700, userSelect: 'none' }}>{prefix}</Box>
                <Box sx={{ fontFamily: 'monospace' }}>{line.value}</Box>
              </Box>
            );
          })}
        </Box>
      </Paper>
    );
  };

  const renderSideBySide = () => {
    // Reconstruct separate aligned lists of lines
    const alignedA: { type: 'removed' | 'unchanged' | 'empty'; value: string; lineNum?: number }[] = [];
    const alignedB: { type: 'added' | 'unchanged' | 'empty'; value: string; lineNum?: number }[] = [];

    diff.forEach((line) => {
      if (line.type === 'unchanged') {
        alignedA.push({ type: 'unchanged', value: line.value, lineNum: line.lineA });
        alignedB.push({ type: 'unchanged', value: line.value, lineNum: line.lineB });
      } else if (line.type === 'removed') {
        alignedA.push({ type: 'removed', value: line.value, lineNum: line.lineA });
        alignedB.push({ type: 'empty', value: '' });
      } else if (line.type === 'added') {
        alignedA.push({ type: 'empty', value: '' });
        alignedB.push({ type: 'added', value: line.value, lineNum: line.lineB });
      }
    });

    return (
      <Stack direction="row" spacing={1} sx={{ width: '100%', maxHeight: 450, overflow: 'hidden' }}>
        {/* Panel A */}
        <Paper variant="outlined" sx={{ flex: 1, overflow: 'auto', borderRadius: 2, bgcolor: '#fafafa', p: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, px: 1 }}>
            {labelA}
          </Typography>
          <Box sx={{ fontFamily: 'monospace', fontSize: '0.8rem', whiteSpace: 'pre-wrap' }}>
            {alignedA.map((line, idx) => (
              <Box
                key={idx}
                sx={{
                  display: 'flex',
                  bgcolor: line.type === 'removed' ? '#ffebee' : 'transparent',
                  color: line.type === 'removed' ? '#c62828' : 'inherit',
                  minHeight: '1.4em',
                  px: 1,
                }}
              >
                <Typography variant="caption" sx={{ width: 30, opacity: 0.4, mr: 1, userSelect: 'none' }}>
                  {line.lineNum || ''}
                </Typography>
                <Box>{line.value}</Box>
              </Box>
            ))}
          </Box>
        </Paper>

        {/* Panel B */}
        <Paper variant="outlined" sx={{ flex: 1, overflow: 'auto', borderRadius: 2, bgcolor: '#fafafa', p: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, px: 1 }}>
            {labelB}
          </Typography>
          <Box sx={{ fontFamily: 'monospace', fontSize: '0.8rem', whiteSpace: 'pre-wrap' }}>
            {alignedB.map((line, idx) => (
              <Box
                key={idx}
                sx={{
                  display: 'flex',
                  bgcolor: line.type === 'added' ? '#e8f5e9' : 'transparent',
                  color: line.type === 'added' ? '#2e7d32' : 'inherit',
                  minHeight: '1.4em',
                  px: 1,
                }}
              >
                <Typography variant="caption" sx={{ width: 30, opacity: 0.4, mr: 1, userSelect: 'none' }}>
                  {line.lineNum || ''}
                </Typography>
                <Box>{line.value}</Box>
              </Box>
            ))}
          </Box>
        </Paper>
      </Stack>
    );
  };

  return (
    <Stack spacing={2} sx={{ width: '100%' }}>
      <Tabs value={tab} onChange={(e, next) => setTab(next)} size="small">
        <Tab label="Unified Diff" />
        <Tab label="Side-by-Side" />
      </Tabs>
      {tab === 0 ? renderUnified() : renderSideBySide()}
    </Stack>
  );
}
