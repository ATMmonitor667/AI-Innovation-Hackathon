/**
 * Ingest: text PDFs and slide exports -> text with page numbers; links ->
 * read / partly read / couldn't read, with a reason. Never pretend a source
 * was read.
 * TODO(A): unpdf for PDFs; fetch links server-side with a short timeout.
 */
export interface ExtractedPage {
  sourceId: string;
  page: number;
  text: string;
}
