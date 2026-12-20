import React from 'react';
import { RankedStudentRow, RankingMode, SchoolHeaderConfig } from '../types/ranker';
import { formatClassSection, formatMarks, formatPageRef } from '../utils/ranking';

interface PrintReportSheetProps {
  rows: RankedStudentRow[];
  header: SchoolHeaderConfig;
  rankingMode: RankingMode;
}

/**
 * Dedicated print-ready A4 view rendered exclusively inside @media print.
 * Ensures crisp borders, tabular-nums, repeating table header, bold red uncertain names,
 * and hidden interactive controls.
 */
export function PrintReportSheet({ rows, header, rankingMode }: PrintReportSheetProps) {
  const modeLabel =
    rankingMode === 'competition'
      ? 'Competition Ranking (1, 2, 2, 4)'
      : 'Dense Ranking (1, 2, 3)';

  const uncertainCount = rows.filter((r) => r.hasUncertainName).length;
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="print-only">
      <div style={{ textAlign: 'center', marginBottom: '12pt' }}>
        <h1 style={{ fontSize: '15pt', fontWeight: 700, margin: 0, color: '#0f172a' }}>
          {header.schoolName.trim() || 'Holistic Progress Report — Merit Rank List'}
        </h1>
        <p style={{ fontSize: '10pt', margin: '3pt 0 0', color: '#334155' }}>
          {[
            header.schoolName.trim() ? header.examTitle.trim() : header.districtLine.trim(),
            header.classLabel.trim() ? `Class: ${header.classLabel.trim()}` : '',
            header.academicSession.trim() ? `Session: ${header.academicSession.trim()}` : '',
          ]
            .filter(Boolean)
            .join('  |  ')}
        </p>
        <p style={{ fontSize: '8pt', margin: '4pt 0 0', color: '#64748b' }}>
          Sorted strictly by Marks Obtained (descending) · {modeLabel} · Records: {rows.length}
          {uncertainCount > 0 ? ` · Bold red names require verification (${uncertainCount})` : ''} · Printed: {dateStr}
        </p>
      </div>

      <table className="print-table">
        <thead>
          <tr>
            <th style={{ width: '10%', textAlign: 'right' }}>New Rank</th>
            <th style={{ width: '32%' }}>Name</th>
            <th style={{ width: '12%' }}>Class / Sec</th>
            <th style={{ width: '12%', textAlign: 'right' }}>Old Roll No.</th>
            <th style={{ width: '13%', textAlign: 'right' }}>Marks Obtained</th>
            <th style={{ width: '13%' }}>Status / Notes</th>
            <th style={{ width: '8%', textAlign: 'right' }}>Page Ref</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td
                style={{
                  textAlign: 'right',
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: 'tabular-nums',
                  fontWeight: 700,
                }}
              >
                {row.effectiveRank !== null ? row.effectiveRank : '—'}
              </td>
              <td
                style={
                  row.hasUncertainName
                    ? {
                        color: '#dc2626',
                        fontWeight: 700,
                        backgroundColor: '#fef2f2',
                      }
                    : { fontWeight: 600, color: '#0f172a' }
                }
              >
                {row.displayName}
              </td>
              <td>{formatClassSection(row)}</td>
              <td
                style={{
                  textAlign: 'right',
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {row.oldRoll.trim() || '—'}
              </td>
              <td
                style={{
                  textAlign: 'right',
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: 'tabular-nums',
                  fontWeight: 700,
                }}
              >
                {formatMarks(row.marksObtained)}
              </td>
              <td
                style={{
                  color: /ab|ml|medical|verify/i.test(row.statusNote) ? '#b45309' : '#334155',
                  fontWeight: /ab|ml|medical|verify/i.test(row.statusNote) ? 700 : 400,
                }}
              >
                {[row.statusNote.trim(), row.isTied ? 'TIE' : ''].filter(Boolean).join(' · ')}
              </td>
              <td
                style={{
                  textAlign: 'right',
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatPageRef(row)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
