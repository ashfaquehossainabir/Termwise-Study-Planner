import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api.js';
import { useFeedback } from '../context/FeedbackContext.jsx';

const EMPTY = [];

function useList(name, params) {
  const search = params ? `?${new URLSearchParams(params)}` : '';
  const query = useQuery({
    queryKey: ['data', name, params ?? null],
    queryFn: () => api(`/${name}${search}`),
    placeholderData: params ? keepPreviousData : undefined,
  });
  return { ...query, items: query.data ?? EMPTY };
}

export const useNotes = () => useList('notes');
export const useDecks = (today) => useList('decks', { today });
export const useCards = (deck) => useList('cards', { deck });
export const useClasses = () => useList('classes');
export const useTasks = () => useList('tasks');
export const useExams = () => useList('exams');
export const useBlocks = (from, to) => useList('blocks', { from, to });
export const useLogs = (from, to) => useList('focus', { from, to });
export const useSummary = (from, to, today) => useList('focus/summary', { from, to, today });

export function useSubjects() {
  const query = useList('subjects');
  const byId = useMemo(() => new Map(query.items.map((subject) => [subject.id, subject])), [query.items]);
  return { ...query, byId };
}

// Everything on screen is linked (a finished block changes the weekly total), so any
// change refreshes all lists that are in view.
export function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ['data'] });
}

export function useSave(name) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, ...body }) => api(id ? `/${name}/${id}` : `/${name}`, { method: id ? 'PUT' : 'POST', body }),
    onSuccess: refresh,
  });
}

// Creates an empty note and opens it.
export function useAddNote() {
  const save = useSave('notes');
  const navigate = useNavigate();
  const { toast } = useFeedback();
  return async (defaults) => {
    if (save.isPending) return;
    try {
      const note = await save.mutateAsync(defaults);
      navigate(`/notes?note=${note.id}`);
    } catch (error) {
      toast(error.message, { error: true });
    }
  };
}

export function useRemove(name) {
  const refresh = useRefresh();
  const { toast } = useFeedback();
  return useMutation({
    mutationFn: (id) => api(`/${name}/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
    onError: (error) => toast(error.message, { error: true }),
  });
}

// Ticks a task or block. The tick shows at once and is undone if saving fails.
export function useToggle(name) {
  const client = useQueryClient();
  const refresh = useRefresh();
  const { toast } = useFeedback();
  return useMutation({
    mutationFn: ({ id, done, today }) => api(`/${name}/${id}/done`, { method: 'PATCH', body: { done, today } }),
    async onMutate({ id, done, today }) {
      await client.cancelQueries({ queryKey: ['data', name] });
      const before = client.getQueriesData({ queryKey: ['data', name] });
      client.setQueriesData({ queryKey: ['data', name] }, (items) => items?.map((item) => (item.id === id ? { ...item, done, ...(today && { completedOn: done ? today : null }) } : item)));
      return { before };
    },
    onError(error, variables, context) {
      context?.before.forEach(([key, value]) => client.setQueryData(key, value));
      toast(error.message, { error: true });
    },
    onSettled: refresh,
  });
}
