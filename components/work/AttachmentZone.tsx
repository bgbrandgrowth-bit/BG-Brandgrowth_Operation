'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { attachmentApi, TaskAttachment } from '@/lib/production-api';
import { Paperclip, Upload, Trash2, Download, FileText, Image as ImageIcon,
         FileSpreadsheet, FileVideo, Archive, X } from 'lucide-react';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024)        return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileIcon({ mime }: { mime: string | null }) {
  const cls = 'h-8 w-8';
  if (!mime) return <FileText className={`${cls} text-zinc-400`} />;
  if (mime.startsWith('image/'))      return <ImageIcon className={`${cls} text-purple-400`} />;
  if (mime === 'application/pdf')     return <FileText className={`${cls} text-red-400`} />;
  if (mime.includes('excel') || mime.includes('spreadsheet'))
                                      return <FileSpreadsheet className={`${cls} text-green-500`} />;
  if (mime.startsWith('video/'))      return <FileVideo className={`${cls} text-blue-400`} />;
  if (mime.includes('zip'))           return <Archive className={`${cls} text-yellow-500`} />;
  return <FileText className={`${cls} text-zinc-400`} />;
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface AttachmentZoneProps {
  /** Attach to a deliverable */
  deliverableId?: number;
  /** Attach to a task */
  taskId?: number;
  currentUserId: number | null;
  readOnly?: boolean;
  compact?: boolean;
}

export function AttachmentZone({ deliverableId, taskId, currentUserId, readOnly = false, compact = false }: AttachmentZoneProps) {
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [loading, setLoading]   = useState(true);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let data: TaskAttachment[];
      if (deliverableId) {
        data = await attachmentApi.forDeliverable(deliverableId) as TaskAttachment[];
      } else if (taskId) {
        data = await attachmentApi.forTask(taskId) as TaskAttachment[];
      } else {
        data = [];
      }
      setAttachments(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, [deliverableId, taskId]);

  useEffect(() => { load(); }, [load]);

  async function uploadFile(file: File) {
    const MAX_SIZE = 20 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setError('File exceeds 20 MB limit.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      let uploaded: TaskAttachment;
      if (deliverableId) {
        uploaded = await attachmentApi.uploadForDeliverable(deliverableId, file);
      } else if (taskId) {
        uploaded = await attachmentApi.uploadForTask(taskId!, file);
      } else {
        return;
      }
      setAttachments(prev => [uploaded, ...prev]);
    } catch {
      setError('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files) return;
    Array.from(files).forEach(uploadFile);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  }

  async function handleDelete(id: number) {
    await attachmentApi.destroy(id);
    setAttachments(prev => prev.filter(a => a.id !== id));
  }

  const isImg = (mime: string | null) => mime?.startsWith('image/') ?? false;

  if (compact && attachments.length === 0 && readOnly) return null;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-600 uppercase tracking-wide">
          <Paperclip className="h-3.5 w-3.5" />
          Attachments {attachments.length > 0 && <span className="text-zinc-400 font-normal">({attachments.length})</span>}
        </div>
        {!readOnly && (
          <button
            onClick={() => inputRef.current?.click()}
            className="text-xs text-blue-500 hover:text-blue-600 flex items-center gap-1"
          >
            <Upload className="h-3 w-3" /> Add file
          </button>
        )}
      </div>

      {/* Drop zone (only shown when not read-only) */}
      {!readOnly && (
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`
            relative border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all
            ${dragging
              ? 'border-blue-400 bg-blue-50'
              : 'border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50'}
          `}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            onChange={e => handleFiles(e.target.files)}
          />
          {uploading ? (
            <div className="flex items-center justify-center gap-2 text-sm text-zinc-500">
              <div className="h-4 w-4 border-2 border-zinc-300 border-t-blue-500 rounded-full animate-spin" />
              Uploading…
            </div>
          ) : (
            <>
              <Upload className="h-5 w-5 text-zinc-300 mx-auto mb-1" />
              <p className="text-xs text-zinc-500">Drop files here or click to browse</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">PDF, images, docs, zip · max 20 MB</p>
            </>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
          <X className="h-3.5 w-3.5 shrink-0" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Attachment list */}
      {loading ? (
        <div className="h-8 flex items-center justify-center">
          <div className="h-4 w-4 border-2 border-zinc-200 border-t-blue-400 rounded-full animate-spin" />
        </div>
      ) : attachments.length > 0 ? (
        <div className="space-y-1.5">
          {attachments.map(att => (
            <div key={att.id} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-zinc-50 group border border-transparent hover:border-zinc-100 transition-colors">
              {isImg(att.mime_type) ? (
                /* Image thumbnail */
                // eslint-disable-next-line @next/next/no-img-element
                <img src={att.url} alt={att.filename} className="h-8 w-8 rounded object-cover border border-zinc-200" />
              ) : (
                <FileIcon mime={att.mime_type} />
              )}

              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-zinc-800 truncate">{att.filename}</p>
                <p className="text-[11px] text-zinc-400">
                  {formatBytes(att.size)} · {att.uploader?.name}
                </p>
              </div>

              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <a
                  href={attachmentApi.downloadUrl(att.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="p-1 text-zinc-400 hover:text-blue-500 rounded transition-colors"
                  title="Download"
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
                {!readOnly && att.uploader?.id === currentUserId && (
                  <button
                    onClick={() => handleDelete(att.id)}
                    className="p-1 text-zinc-400 hover:text-red-500 rounded transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        !compact && (
          <p className="text-xs text-zinc-400 text-center py-2">No attachments yet</p>
        )
      )}
    </div>
  );
}
