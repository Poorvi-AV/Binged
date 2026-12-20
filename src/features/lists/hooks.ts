import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import type { CollectionKind, TitleType } from '../../lib/database.types';
import type { PlannedAutoGroup } from '../../lib/lists';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  addCollectionItem,
  createCollection,
  deleteCollection,
  getCollection,
  getCollectionItems,
  getCollectionTop3,
  getListsContainingTitle,
  getMyCollections,
  removeCollectionItem,
  renameCollection,
  runAutoGroup,
  setCollectionTopPicks,
  type CollectionWithCount,
} from './api';

export function useMyCollections(type: TitleType) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['collections', user?.id, type],
    queryFn: () => getMyCollections(user!.id, type),
    enabled: Boolean(user?.id && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useCollection(collectionId: string | undefined) {
  return useQuery({
    queryKey: ['collection', collectionId],
    queryFn: () => getCollection(collectionId!),
    enabled: Boolean(collectionId && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useCollectionItems(collectionId: string | undefined) {
  return useQuery({
    queryKey: ['collectionItems', collectionId],
    queryFn: () => getCollectionItems(collectionId!),
    enabled: Boolean(collectionId && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useCollectionTop3(collectionId: string | undefined) {
  return useQuery({
    queryKey: ['collectionTop3', collectionId],
    queryFn: () => getCollectionTop3(collectionId!),
    enabled: Boolean(collectionId && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useListsContaining(titleId: number | undefined) {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ['listsContaining', user?.id, titleId],
    queryFn: () => getListsContainingTitle(user!.id, titleId!),
    enabled: Boolean(user?.id && titleId && isSupabaseConfigured),
    staleTime: 60_000,
  });

  const set = useMemo(() => new Set(query.data ?? []), [query.data]);

  return { ...query, collectionIds: set };
}

export function useCreateCollection() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      name: string;
      type: TitleType;
      kind?: CollectionKind;
    }) => {
      if (!user) {
        throw new Error('You must be signed in to create a list.');
      }
      return createCollection({
        userId: user.id,
        name: params.name,
        type: params.type,
        kind: params.kind,
      });
    },
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({
        queryKey: ['collections', user?.id, created.type],
      });
    },
  });
}

export function useRenameCollection() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: { collectionId: string; name: string }) =>
      renameCollection(params),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['collection', updated.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ['collections', user?.id, updated.type],
        }),
      ]);
    },
  });
}

export function useDeleteCollection() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: { collectionId: string; type: TitleType }) =>
      deleteCollection(params.collectionId),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: ['collections', user?.id, variables.type],
      });
    },
  });
}

export function useAddCollectionItem() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      collectionId: string;
      titleId: number;
      type: TitleType;
    }) =>
      addCollectionItem({
        collectionId: params.collectionId,
        titleId: params.titleId,
      }),
    onMutate: async (variables) => {
      const key = ['listsContaining', user?.id, variables.titleId];
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<string[]>(key);
      if (prev && !prev.includes(variables.collectionId)) {
        queryClient.setQueryData<string[]>(key, [...prev, variables.collectionId]);
      }
      return { prev, key };
    },
    onError: (_err, _variables, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(context.key, context.prev);
      }
    },
    onSettled: async (_data, _err, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['collectionItems', variables.collectionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['collectionTop3', variables.collectionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['collections', user?.id, variables.type],
        }),
        queryClient.invalidateQueries({
          queryKey: ['listsContaining', user?.id, variables.titleId],
        }),
      ]);
    },
  });
}

export function useRemoveCollectionItem() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      collectionId: string;
      titleId: number;
      type: TitleType;
    }) =>
      removeCollectionItem({
        collectionId: params.collectionId,
        titleId: params.titleId,
      }),
    onMutate: async (variables) => {
      const key = ['listsContaining', user?.id, variables.titleId];
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<string[]>(key);
      if (prev) {
        queryClient.setQueryData<string[]>(
          key,
          prev.filter((id) => id !== variables.collectionId)
        );
      }
      return { prev, key };
    },
    onError: (_err, _variables, context) => {
      if (context?.prev !== undefined) {
        queryClient.setQueryData(context.key, context.prev);
      }
    },
    onSettled: async (_data, _err, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['collectionItems', variables.collectionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['collectionTop3', variables.collectionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['collections', user?.id, variables.type],
        }),
        queryClient.invalidateQueries({
          queryKey: ['listsContaining', user?.id, variables.titleId],
        }),
      ]);
    },
  });
}

export function useSetTopPicks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: { collectionId: string; titleIds: number[] }) =>
      setCollectionTopPicks(params),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['collectionItems', variables.collectionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['collectionTop3', variables.collectionId],
        }),
      ]);
    },
  });
}

export function useAutoGroup() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      type: TitleType;
      groups: PlannedAutoGroup[];
      existingCollections: CollectionWithCount[];
    }) => {
      if (!user) {
        throw new Error('You must be signed in to organise lists.');
      }
      return runAutoGroup({
        userId: user.id,
        type: params.type,
        groups: params.groups,
        existingCollections: params.existingCollections,
      });
    },
    onSettled: async (_data, _err, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['collections', user?.id, variables.type],
        }),
        queryClient.invalidateQueries({ queryKey: ['collectionItems'] }),
        queryClient.invalidateQueries({ queryKey: ['collectionTop3'] }),
      ]);
    },
  });
}
