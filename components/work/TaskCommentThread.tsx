'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { commentApi, TaskComment } from '@/lib/production-api';
import { MessageSquare, Send, Pencil, Trash2, CornerDownRight, X } from 'lucide-react';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 7 ? `${d}d ago` : new Date(iso).toLocaleDateString();
}

function Avatar({ name, size = 6 }: { name: string; size?: number }) {
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className={`h-${size} w-${size} rounded-full bg-blue-100 flex items-center justify-center shrink-0`}>
      <span className="text-[10px] font-semibold text-blue-700">{initials}</span>
    </div>
  );
}

// ─── Comment Item ─────────────────────────────────────────────────────────────

interface CommentItemProps {
  comment: TaskComment;
  currentUserId: number | null;
  depth?: number;
  onReply: (parentId: number, parentAuthor: string) => void;
  onEdit: (comment: TaskComment) => void;
  onDelete: (id: number) => void;
}

function CommentItem({ comment, currentUserId, depth = 0, onReply, onEdit, onDelete }: CommentItemProps) {
  const isOwn    = comment.user_id === currentUserId;
  const maxDepth = 1; // only 1 level of threading

  return (
    <div className={`${depth > 0 ? 'ml-8 mt-1' : ''}`}>
      <div className="flex gap-2.5 group">
        <Avatar name={comment.author?.name ?? '?'} size={7} />

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-semibold text-zinc-800">{comment.author?.name}</span>
            <span className="text-[11px] text-zinc-400">{relativeTime(comment.created_at)}</span>
          </div>

          <p className="mt-0.5 text-sm text-zinc-700 whitespace-pre-wrap break-words">
            {comment.body}
          </p>

          <div className="flex items-center gap-3 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {depth < maxDepth && (
              <button
                onClick={() => onReply(comment.id, comment.author?.name ?? '')}
                className="text-[11px] text-zinc-400 hover:text-blue-500 flex items-center gap-0.5"
              >
                <CornerDownRight className="h-3 w-3" /> Reply
              </button>
            )}
            {isOwn && (
              <>
                <button onClick={() => onEdit(comment)} className="text-[11px] text-zinc-400 hover:text-zinc-600 flex items-center gap-0.5">
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button onClick={() => onDelete(comment.id)} className="text-[11px] text-zinc-400 hover:text-red-500 flex items-center gap-0.5">
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Replies */}
      {comment.replies?.map(reply => (
        <CommentItem
          key={reply.id}
          comment={reply}
          currentUserId={currentUserId}
          depth={depth + 1}
          onReply={onReply}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface TaskCommentThreadProps {
  taskId: number;
  taskTitle?: string;
  currentUserId: number | null;
  onClose?: () => void;
}

export function TaskCommentThread({ taskId, taskTitle, currentUserId, onClose }: TaskCommentThreadProps) {
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [loading, setLoading]   = useState(true);
  const [body, setBody]         = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replyTo, setReplyTo]   = useState<{ id: number; author: string } | null>(null);
  const [editing, setEditing]   = useState<TaskComment | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await commentApi.list(taskId);
      setComments(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => { load(); }, [load]);

  // Scroll to bottom on new comments
  useEffect(() => {
    if (!loading) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [comments.length, loading]);

  function startReply(parentId: number, parentAuthor: string) {
    setEditing(null);
    setReplyTo({ id: parentId, author: parentAuthor });
    setBody('');
    setTimeout(() => textRef.current?.focus(), 50);
  }

  function startEdit(comment: TaskComment) {
    setReplyTo(null);
    setEditing(comment);
    setBody(comment.body);
    setTimeout(() => textRef.current?.focus(), 50);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || submitting) return;

    setSubmitting(true);
    try {
      if (editing) {
        const updated = await commentApi.update(editing.id, body.trim());
        setComments(prev => prev.map(c => {
          if (c.id === editing.id) return updated as TaskComment;
          const updatedReplies = c.replies?.map(r => r.id === editing.id ? updated as TaskComment : r);
          return { ...c, replies: updatedReplies };
        }));
        setEditing(null);
      } else {
        const newComment = await commentApi.create(taskId, body.trim(), replyTo?.id);
        if (replyTo) {
          setComments(prev => prev.map(c =>
            c.id === replyTo.id
              ? { ...c, replies: [...(c.replies ?? []), newComment as TaskComment] }
              : c
          ));
          setReplyTo(null);
        } else {
          setComments(prev => [...prev, newComment as TaskComment]);
        }
      }
      setBody('');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    await commentApi.destroy(id);
    setComments(prev => prev
      .filter(c => c.id !== id)
      .map(c => ({ ...c, replies: c.replies?.filter(r => r.id !== id) }))
    );
  }

  const totalCount = comments.reduce((acc, c) => acc + 1 + (c.replies?.length ?? 0), 0);

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-zinc-500" />
          <span className="text-sm font-semibold text-zinc-800">
            Comments {totalCount > 0 && <span className="text-zinc-400 font-normal">({totalCount})</span>}
          </span>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-600 transition-colors p-1 rounded hover:bg-zinc-100">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {taskTitle && (
        <div className="px-4 py-2 bg-zinc-50 border-b border-zinc-100 shrink-0">
          <p className="text-xs text-zinc-500 truncate">Task: <span className="font-medium text-zinc-700">{taskTitle}</span></p>
        </div>
      )}

      {/* Thread */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 min-h-0">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="h-5 w-5 border-2 border-zinc-200 border-t-blue-500 rounded-full animate-spin" />
          </div>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-zinc-400">
            <MessageSquare className="h-8 w-8 mb-2 opacity-30" />
            <p className="text-sm">No comments yet</p>
            <p className="text-xs mt-0.5">Be the first to add a comment</p>
          </div>
        ) : (
          comments.map(comment => (
            <CommentItem
              key={comment.id}
              comment={comment}
              currentUserId={currentUserId}
              onReply={startReply}
              onEdit={startEdit}
              onDelete={handleDelete}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="border-t border-zinc-100 px-4 py-3 shrink-0">
        {(replyTo || editing) && (
          <div className="flex items-center justify-between mb-2 text-xs text-zinc-500 bg-zinc-50 rounded-md px-2.5 py-1.5">
            <span>
              {editing ? (
                <><Pencil className="inline h-3 w-3 mr-1 text-blue-400" />Editing comment</>
              ) : (
                <><CornerDownRight className="inline h-3 w-3 mr-1 text-blue-400" />Replying to <strong>{replyTo?.author}</strong></>
              )}
            </span>
            <button onClick={() => { setReplyTo(null); setEditing(null); setBody(''); }} className="hover:text-red-500 transition-colors ml-2">
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <textarea
            ref={textRef}
            value={body}
            onChange={e => setBody(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e); }
            }}
            placeholder={replyTo ? `Reply to ${replyTo.author}…` : 'Add a comment…'}
            rows={2}
            className="flex-1 resize-none rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition-colors"
            disabled={submitting}
          />
          <button
            type="submit"
            disabled={!body.trim() || submitting}
            className="self-end h-9 w-9 flex items-center justify-center rounded-lg bg-blue-500 text-white disabled:opacity-40 hover:bg-blue-600 active:bg-blue-700 transition-colors shrink-0"
          >
            {submitting ? (
              <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </button>
        </form>
        <p className="text-[11px] text-zinc-400 mt-1">Enter to send · Shift+Enter for newline</p>
      </div>
    </div>
  );
}
