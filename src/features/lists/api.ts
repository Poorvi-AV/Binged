import type {
  Collection,
  CollectionItem,
  CollectionKind,
  Profile,
  Title,
  TitleType,
} from '../../lib/database.types';
import type { PlannedAutoGroup } from '../../lib/lists';
import { supabase } from '../../lib/supabase';

export interface CollectionWithCount extends Collection {
  itemCount: number;
}

export interface CollectionWithOwner extends Collection {
  owner: Profile;
}

export interface CollectionItemWithTitle extends CollectionItem {
  title: Title;
}

export interface Top3Title {
  title: Title;
  rating: number | null;
}

interface RawCollectionWithCount extends Collection {
  collection_items: { count: number }[];
}

export async function getMyCollections(
  userId: string,
  type: TitleType
): Promise<CollectionWithCount[]> {
  const { data, error } = await supabase
    .from('collections')
    .select('*, collection_items(count)')
    .eq('user_id', userId)
    .eq('type', type)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as unknown as RawCollectionWithCount[];
  return rows.map((row) => ({
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    type: row.type,
    kind: row.kind,
    position: row.position,
    created_at: row.created_at,
    itemCount: row.collection_items?.[0]?.count ?? 0,
  }));
}

export async function getCollection(
  collectionId: string
): Promise<CollectionWithOwner | null> {
  const { data, error } = await supabase
    .from('collections')
    .select('*, owner:profiles!inner(*)')
    .eq('id', collectionId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as unknown as CollectionWithOwner | null;
}

export async function getCollectionItems(
  collectionId: string
): Promise<CollectionItemWithTitle[]> {
  const { data, error } = await supabase
    .from('collection_items')
    .select('*, title:titles!inner(*)')
    .eq('collection_id', collectionId)
    .order('added_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as CollectionItemWithTitle[];
}

export async function getCollectionTop3(
  collectionId: string
): Promise<Top3Title[]> {
  const { data: topRows, error: rpcError } = await supabase.rpc(
    'collection_top3',
    { p_collection: collectionId }
  );

  if (rpcError) {
    throw rpcError;
  }

  if (!topRows || topRows.length === 0) {
    return [];
  }

  const ids = topRows.map((row) => row.title_id);
  const { data: titleRows, error: titlesError } = await supabase
    .from('titles')
    .select('*')
    .in('id', ids);

  if (titlesError) {
    throw titlesError;
  }

  const titleById = new Map<number, Title>();
  for (const t of titleRows ?? []) {
    titleById.set(t.id, t);
  }

  const ordered: Top3Title[] = [];
  for (const row of topRows) {
    const title = titleById.get(row.title_id);
    if (title) {
      ordered.push({ title, rating: row.rating });
    }
  }
  return ordered;
}

export async function getListsContainingTitle(
  userId: string,
  titleId: number
): Promise<string[]> {
  const { data, error } = await supabase
    .from('collection_items')
    .select('collection_id, collections!inner(user_id)')
    .eq('title_id', titleId)
    .eq('collections.user_id', userId);

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => row.collection_id);
}

function mapCollectionError(error: { code?: string; message: string }): Error {
  if (error.code === '23505') {
    return new Error('You already have a list with that name.');
  }
  return new Error(error.message);
}

export async function createCollection(params: {
  userId: string;
  name: string;
  type: TitleType;
  kind?: CollectionKind;
}): Promise<Collection> {
  const { data, error } = await supabase
    .from('collections')
    .insert({
      user_id: params.userId,
      name: params.name.trim(),
      type: params.type,
      kind: params.kind ?? 'custom',
    })
    .select('*')
    .single();

  if (error) {
    throw mapCollectionError(error);
  }

  return data;
}

export async function renameCollection(params: {
  collectionId: string;
  name: string;
}): Promise<Collection> {
  const { data, error } = await supabase
    .from('collections')
    .update({ name: params.name.trim() })
    .eq('id', params.collectionId)
    .select('*')
    .single();

  if (error) {
    throw mapCollectionError(error);
  }

  return data;
}

export async function deleteCollection(collectionId: string): Promise<void> {
  const { error } = await supabase
    .from('collections')
    .delete()
    .eq('id', collectionId);

  if (error) {
    throw error;
  }
}

function mapItemWriteError(error: { code?: string; message: string }): Error {
  if (error.message.includes('Title type does not match list type')) {
    return new Error('Movies and series cannot be mixed in the same list.');
  }
  if (
    error.code === '42501' ||
    error.message.toLowerCase().includes('row-level security') ||
    error.message.toLowerCase().includes('permission')
  ) {
    return new Error('You do not have permission to edit this list.');
  }
  return new Error(error.message);
}

export async function addCollectionItem(params: {
  collectionId: string;
  titleId: number;
}): Promise<void> {
  const { error } = await supabase.from('collection_items').upsert(
    {
      collection_id: params.collectionId,
      title_id: params.titleId,
    },
    {
      onConflict: 'collection_id,title_id',
      ignoreDuplicates: true,
    }
  );

  if (error) {
    throw mapItemWriteError(error);
  }
}

export async function removeCollectionItem(params: {
  collectionId: string;
  titleId: number;
}): Promise<void> {
  const { error } = await supabase
    .from('collection_items')
    .delete()
    .eq('collection_id', params.collectionId)
    .eq('title_id', params.titleId);

  if (error) {
    throw mapItemWriteError(error);
  }
}

export async function setCollectionTopPicks(params: {
  collectionId: string;
  titleIds: number[];
}): Promise<void> {
  const { error } = await supabase.rpc('set_collection_top_picks', {
    p_collection: params.collectionId,
    p_title_ids: params.titleIds,
  });

  if (error) {
    throw error;
  }
}

export async function runAutoGroup(params: {
  userId: string;
  type: TitleType;
  groups: PlannedAutoGroup[];
  existingCollections: CollectionWithCount[];
}): Promise<{ listsCreated: number; titlesAdded: number }> {
  let listsCreated = 0;
  let titlesAdded = 0;

  const existingByName = new Map<string, CollectionWithCount>();
  for (const col of params.existingCollections) {
    existingByName.set(col.name.trim().toLowerCase(), col);
  }

  for (const group of params.groups) {
    try {
      const existing = existingByName.get(group.name.trim().toLowerCase());
      let targetId: string;

      if (existing) {
        targetId = existing.id;
      } else {
        const created = await createCollection({
          userId: params.userId,
          name: group.name,
          type: params.type,
          kind: group.kind,
        });
        targetId = created.id;
        listsCreated += 1;
      }

      if (group.titleIds.length > 0) {
        const rows = group.titleIds.map((titleId) => ({
          collection_id: targetId,
          title_id: titleId,
        }));

        const { error } = await supabase
          .from('collection_items')
          .upsert(rows, {
            onConflict: 'collection_id,title_id',
            ignoreDuplicates: true,
          });

        if (error) {
          throw error;
        }
        titlesAdded += group.titleIds.length;
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      throw new Error(
        `Stopped while updating "${group.name}": ${reason}`
      );
    }
  }

  return { listsCreated, titlesAdded };
}
