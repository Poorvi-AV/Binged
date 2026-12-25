export type TitleType = 'movie' | 'series';
export type WatchStatus = 'watching' | 'completed';
export type CollectionKind = 'custom' | 'auto_genre' | 'auto_language';
export type ReportTargetType = 'comment' | 'review' | 'profile';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          bio: string | null;
          persona: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          username: string;
          display_name?: string | null;
          avatar_url?: string | null;
          bio?: string | null;
          persona?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          display_name?: string | null;
          avatar_url?: string | null;
          bio?: string | null;
          persona?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      titles: {
        Row: {
          id: number;
          tmdb_id: number;
          type: TitleType;
          name: string;
          poster_path: string | null;
          backdrop_path: string | null;
          overview: string | null;
          release_year: number | null;
          runtime_minutes: number | null;
          episode_count: number | null;
          genres: string[];
          original_language: string | null;
          cached_at: string;
        };
        Insert: {
          tmdb_id: number;
          type: TitleType;
          name: string;
          poster_path?: string | null;
          backdrop_path?: string | null;
          overview?: string | null;
          release_year?: number | null;
          runtime_minutes?: number | null;
          episode_count?: number | null;
          genres?: string[];
          original_language?: string | null;
          cached_at?: string;
        };
        Update: {
          tmdb_id?: number;
          type?: TitleType;
          name?: string;
          poster_path?: string | null;
          backdrop_path?: string | null;
          overview?: string | null;
          release_year?: number | null;
          runtime_minutes?: number | null;
          episode_count?: number | null;
          genres?: string[];
          original_language?: string | null;
          cached_at?: string;
        };
        Relationships: [];
      };
      watch_logs: {
        Row: {
          id: string;
          user_id: string;
          title_id: number;
          rating: number | null;
          review: string | null;
          watched_on: string;
          episodes_watched: number | null;
          season_episodes: Record<string, number> | null;
          status: WatchStatus;
          updated_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title_id: number;
          rating?: number | null;
          review?: string | null;
          watched_on?: string;
          episodes_watched?: number | null;
          season_episodes?: Record<string, number> | null;
          status?: WatchStatus;
          updated_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title_id?: number;
          rating?: number | null;
          review?: string | null;
          watched_on?: string;
          episodes_watched?: number | null;
          season_episodes?: Record<string, number> | null;
          status?: WatchStatus;
          updated_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'watch_logs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'watch_logs_title_id_fkey';
            columns: ['title_id'];
            isOneToOne: false;
            referencedRelation: 'titles';
            referencedColumns: ['id'];
          }
        ];
      };
      collections: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          type: TitleType;
          kind: CollectionKind;
          position: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          type: TitleType;
          kind?: CollectionKind;
          position?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          type?: TitleType;
          kind?: CollectionKind;
          position?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'collections_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      collection_items: {
        Row: {
          collection_id: string;
          title_id: number;
          top_pick_rank: number | null;
          added_at: string;
        };
        Insert: {
          collection_id: string;
          title_id: number;
          top_pick_rank?: number | null;
          added_at?: string;
        };
        Update: {
          collection_id?: string;
          title_id?: number;
          top_pick_rank?: number | null;
          added_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'collection_items_collection_id_fkey';
            columns: ['collection_id'];
            isOneToOne: false;
            referencedRelation: 'collections';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'collection_items_title_id_fkey';
            columns: ['title_id'];
            isOneToOne: false;
            referencedRelation: 'titles';
            referencedColumns: ['id'];
          }
        ];
      };
      follows: {
        Row: {
          follower_id: string;
          following_id: string;
          created_at: string;
        };
        Insert: {
          follower_id: string;
          following_id: string;
          created_at?: string;
        };
        Update: {
          follower_id?: string;
          following_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      comments: {
        Row: {
          id: string;
          user_id: string;
          title_id: number;
          parent_id: string | null;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title_id: number;
          parent_id?: string | null;
          body: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title_id?: number;
          parent_id?: string | null;
          body?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      review_likes: {
        Row: {
          user_id: string;
          log_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          log_id: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          log_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          id: string;
          reporter_id: string;
          target_type: ReportTargetType;
          target_id: string;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          reporter_id: string;
          target_type: ReportTargetType;
          target_id: string;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          reporter_id?: string;
          target_type?: ReportTargetType;
          target_id?: string;
          reason?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      user_stats: {
        Row: {
          user_id: string;
          hours_watched: number | null;
          movies_logged: number;
          series_logged: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      genre_breakdown: {
        Args: { p_user: string };
        Returns: {
          genre: string;
          titles_count: number;
          minutes: number;
        }[];
      };
      collection_top3: {
        Args: { p_collection: string };
        Returns: {
          title_id: number;
          rating: number | null;
        }[];
      };
      get_friend_feed: {
        Args: { p_limit?: number; p_before?: string };
        Returns: {
          log_id: string;
          user_id: string;
          username: string;
          avatar_url: string | null;
          title_id: number;
          rating: number | null;
          review: string | null;
          status: WatchStatus;
          episodes_watched: number | null;
          created_at: string;
        }[];
      };
      username_available: {
        Args: { p_username: string };
        Returns: boolean;
      };
      set_collection_top_picks: {
        Args: { p_collection: string; p_title_ids: number[] };
        Returns: undefined;
      };
    };
    Enums: {
      title_type: TitleType;
    };
  };
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Title = Database['public']['Tables']['titles']['Row'];
export type WatchLog = Database['public']['Tables']['watch_logs']['Row'];
export type Collection = Database['public']['Tables']['collections']['Row'];
export type CollectionItem = Database['public']['Tables']['collection_items']['Row'];
