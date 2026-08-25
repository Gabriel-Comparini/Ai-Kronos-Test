import { createElement, type ReactElement } from "react";
import { Document, Page, StyleSheet, Text, View, type DocumentProps } from "@react-pdf/renderer";
import { DAY_NAMES, pdfCellKey } from "./grid";
import type { PdfDocumentModel, PdfTableSpec } from "./types";

const INK = "#16181d";
const MUTED = "#5a6068";
const HAIRLINE = "#aeb4bb";
const HEADER_BG = "#eef0f2";

function formatEmissionPtBr(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 26,
    paddingBottom: 40,
    paddingHorizontal: 28,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: INK,
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: INK,
    paddingBottom: 6,
  },
  brandLine: {
    fontSize: 8,
    color: MUTED,
    letterSpacing: 1,
    marginBottom: 2,
  },
  docTitle: {
    fontSize: 15,
    fontWeight: "bold",
  },
  targetLabel: {
    fontSize: 11,
    fontWeight: "bold",
    marginTop: 2,
  },
  metaLine: {
    fontSize: 8,
    color: MUTED,
    marginTop: 2,
  },
  body: {
    marginTop: 10,
  },
  emptyState: {
    marginTop: 24,
    fontSize: 10,
    color: MUTED,
    textAlign: "center",
  },
  tableWrap: {
    marginBottom: 16,
  },
  tableTitle: {
    fontSize: 10.5,
    fontWeight: "bold",
  },
  tableSubtitle: {
    fontSize: 7.5,
    color: MUTED,
    marginTop: 1,
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
  },
  headRow: {
    backgroundColor: HEADER_BG,
  },
  cornerCell: {
    width: 68,
  },
  headText: {
    fontSize: 7.5,
    fontWeight: "bold",
  },
  dayCell: {
    width: 68,
    justifyContent: "center",
  },
  dayText: {
    fontSize: 7.5,
    fontWeight: "bold",
  },
  slotCell: {
    flexGrow: 1,
    flexBasis: 0,
    justifyContent: "center",
  },
  subjectText: {
    fontSize: 8,
    fontWeight: "bold",
  },
  detailText: {
    fontSize: 7,
    color: MUTED,
    marginTop: 1,
  },
  bordered: {
    borderWidth: 0.75,
    borderColor: HAIRLINE,
    paddingVertical: 4,
    paddingHorizontal: 5,
    minHeight: 26,
  },
  footer: {
    position: "absolute",
    bottom: 16,
    left: 28,
    right: 28,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 0.75,
    borderTopColor: HAIRLINE,
    paddingTop: 4,
    fontSize: 7.5,
    color: MUTED,
  },
});

function GridHeaderRow(lessonsCount: number): ReactElement {
  const lessonCells = [];
  for (let lesson = 1; lesson <= lessonsCount; lesson += 1) {
    lessonCells.push(
      createElement(
        View,
        { key: `lesson-${lesson}`, style: [styles.slotCell, styles.bordered, styles.headRow] },
        createElement(Text, { style: styles.headText }, `Aula ${lesson}`),
      ),
    );
  }
  return createElement(
    View,
    { style: [styles.row], fixed: false },
    createElement(
      View,
      { style: [styles.cornerCell, styles.bordered, styles.headRow] },
      createElement(Text, { style: styles.headText }, "Dia \\ Aula"),
    ),
    ...lessonCells,
  );
}

function DayRow(table: PdfTableSpec, day: number): ReactElement {
  const slotCells = [];
  for (let lesson = 1; lesson <= table.lessonsCount; lesson += 1) {
    const cell = table.cells[pdfCellKey(day, lesson)];
    const children: ReactElement[] = [];
    if (cell) {
      children.push(createElement(Text, { key: "s", style: styles.subjectText }, cell.subjectName));
      if (cell.detail) {
        children.push(createElement(Text, { key: "d", style: styles.detailText }, cell.detail));
      }
    }
    slotCells.push(
      createElement(View, { key: `slot-${lesson}`, style: [styles.slotCell, styles.bordered] }, ...children),
    );
  }
  return createElement(
    View,
    { key: `day-${day}`, style: styles.row, wrap: false },
    createElement(
      View,
      { style: [styles.dayCell, styles.bordered] },
      createElement(Text, { style: styles.dayText }, DAY_NAMES[day as keyof typeof DAY_NAMES] ?? ""),
    ),
    ...slotCells,
  );
}

function ScheduleTable(table: PdfTableSpec, index: number, days: number[]): ReactElement {
  const rows = [GridHeaderRow(table.lessonsCount)];
  for (const day of days) {
    rows.push(DayRow(table, day));
  }
  return createElement(
    View,
    { key: table.key, style: styles.tableWrap, wrap: false },
    createElement(Text, { style: styles.tableTitle }, `${index + 1}. ${table.title}`),
    createElement(Text, { style: styles.tableSubtitle }, table.subtitle),
    ...rows,
  );
}

export function KronosPdfDocument({
  model,
}: {
  model: PdfDocumentModel;
}): ReactElement<DocumentProps> {
  const bodyChildren: ReactElement[] =
    model.tables.length > 0
      ? model.tables.map((table, index) => ScheduleTable(table, index, model.days))
      : [
          createElement(
            Text,
            { key: "empty", style: styles.emptyState },
            "Nenhuma aula registrada para este escopo.",
          ),
        ];

  return createElement(
    Document,
    {
      title: `KRONOS - Horario ${model.targetLabel}`,
      author: "KRONOS - ETEC Bento Quirino",
      creator: "KRONOS PDF Export",
    },
    createElement(
      Page,
      { size: "A4", orientation: "landscape", style: styles.page },
      createElement(
        View,
        { style: styles.header, fixed: true },
        createElement(Text, { style: styles.brandLine }, "KRONOS | ETEC BENTO QUIRINO"),
        createElement(Text, { style: styles.docTitle }, "Horário Escolar"),
        createElement(Text, { style: styles.targetLabel }, model.targetLabel),
        createElement(
          Text,
          { style: styles.metaLine },
          `Horário ${model.scheduleLabel} | Emitido em ${formatEmissionPtBr(model.emittedAt)} | Grade Dia x Aula`,
        ),
      ),
      createElement(View, { style: styles.body }, ...bodyChildren),
      createElement(
        View,
        { style: styles.footer, fixed: true },
        createElement(Text, null, "Documento gerado automaticamente pelo KRONOS"),
        createElement(
          Text,
          {
            render: (state: { pageNumber: number; totalPages: number }) =>
              `Página ${state.pageNumber} de ${state.totalPages}`,
          },
          "",
        ),
      ),
    ),
  );
}
