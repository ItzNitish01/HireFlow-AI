'use client';

import { Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Send } from 'lucide-react';
import React, { useState } from 'react';

interface MessageItem {
  id: string;
  content: string;
  createdAt: string;
  sender: {
    id: string;
    fullName: string;
    role: string;
  };
}

export function ApplicationMessagesPanel({ applicationId }: { applicationId: string }) {
  const queryClient = useQueryClient();
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);

  const { data: messages, isLoading } = useQuery({
    queryKey: ['application-messages', applicationId],
    queryFn: () => apiFetch<MessageItem[]>(`/applications/${applicationId}/messages`),
  });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSending(true);
    try {
      await apiFetch(`/applications/${applicationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      setContent('');
      await queryClient.invalidateQueries({ queryKey: ['application-messages', applicationId] });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
        <MessageSquare className="h-3.5 w-3.5 text-indigo-600" />
        Direct Messages
      </div>

      <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
        {isLoading ? (
          <p className="text-xs text-slate-400">Loading messages...</p>
        ) : !messages?.length ? (
          <p className="text-xs text-slate-500">No messages yet. Start the conversation below.</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="rounded-lg bg-white p-2.5 text-xs shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  {m.sender.fullName}{' '}
                  <span className="font-normal text-slate-400">({m.sender.role.toLowerCase()})</span>
                </span>
                <span className="text-[10px] text-slate-400">
                  {new Date(m.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-slate-700">{m.content}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <Input
          placeholder="Write a message..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <Button type="submit" size="sm" loading={sending} disabled={!content.trim()}>
          <Send className="h-3.5 w-3.5" />
          Send
        </Button>
      </form>
    </div>
  );
}
