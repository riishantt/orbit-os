// Hand-written to match supabase/migrations/20260702083711_phase1_foundation.sql.
// Local type generation via `supabase gen types` requires a Docker daemon that
// isn't available in this environment — regenerate with the CLI once Docker
// (or a linked project + `supabase gen types typescript --linked`) is available,
// keeping this file's shape as the source of truth in the meantime.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type PriorityEnum = "low" | "medium" | "high";
export type TimeBlockEnum = "morning" | "afternoon" | "evening" | "night";
export type CourseUnitTypeEnum = "video" | "page" | "chapter" | "section" | "custom";
export type CreatedByEnum = "user" | "ai";
export type AttachmentTypeEnum = "file" | "image" | "link";
export type ActorEnum = "user" | "ai";
export type GoalStatusEnum = "active" | "achieved" | "archived";
export type GoalEntityTypeEnum = "category" | "subcategory" | "sub_subcategory" | "task";
export type MemoryCategoryEnum =
  | "personal_profile"
  | "preference"
  | "active_context"
  | "behavioral"
  | "ai_observation";
export type SuggestionTypeEnum =
  | "archived_task"
  | "schedule_change"
  | "insight"
  | "coaching"
  | "other";
export type SuggestionStatusEnum = "pending" | "accepted" | "dismissed" | "later";
export type ReportTypeEnum = "daily_briefing" | "eod_review" | "weekly_review";
export type BriefingStyleEnum = "compact" | "standard" | "detailed" | "executive";
export type NotificationPriorityEnum = "normal" | "silent" | "high";

export interface Database {
  public: {
    Tables: {
      categories: {
        Row: {
          id: string;
          name: string;
          color: string | null;
          sort_order: number;
          icon: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          color?: string | null;
          sort_order?: number;
          icon?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["categories"]["Insert"]>;
        Relationships: [];
      };
      subcategories: {
        Row: {
          id: string;
          category_id: string;
          name: string;
          color: string | null;
          sort_order: number;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          category_id: string;
          name: string;
          color?: string | null;
          sort_order?: number;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["subcategories"]["Insert"]>;
        Relationships: [];
      };
      sub_subcategories: {
        Row: {
          id: string;
          subcategory_id: string;
          name: string;
          color: string | null;
          sort_order: number;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          subcategory_id: string;
          name: string;
          color?: string | null;
          sort_order?: number;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["sub_subcategories"]["Insert"]>;
        Relationships: [];
      };
      category_time_block_order: {
        Row: {
          category_id: string;
          time_block: TimeBlockEnum;
          sort_order: number;
        };
        Insert: {
          category_id: string;
          time_block: TimeBlockEnum;
          sort_order?: number;
        };
        Update: Partial<Database["public"]["Tables"]["category_time_block_order"]["Insert"]>;
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          name: string;
          category_id: string;
          subcategory_id: string | null;
          sub_subcategory_id: string | null;
          priority: PriorityEnum;
          context: string | null;
          archived: boolean;
          archived_at: string | null;
          course_total_units: number | null;
          course_unit_type: CourseUnitTypeEnum | null;
          course_total_hours: number | null;
          course_target_date: string | null;
          course_current_progress: number | null;
          course_source_url: string | null;
          created_by: CreatedByEnum;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          category_id: string;
          subcategory_id?: string | null;
          sub_subcategory_id?: string | null;
          priority?: PriorityEnum;
          context?: string | null;
          archived?: boolean;
          archived_at?: string | null;
          course_total_units?: number | null;
          course_unit_type?: CourseUnitTypeEnum | null;
          course_total_hours?: number | null;
          course_target_date?: string | null;
          course_current_progress?: number | null;
          course_source_url?: string | null;
          created_by?: CreatedByEnum;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["tasks"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "tasks_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      attachments: {
        Row: {
          id: string;
          task_id: string;
          type: AttachmentTypeEnum;
          url: string;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          task_id: string;
          type: AttachmentTypeEnum;
          url: string;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["attachments"]["Insert"]>;
        Relationships: [];
      };
      task_occurrences: {
        Row: {
          id: string;
          task_id: string;
          date: string;
          time_block: TimeBlockEnum;
          due_time: string | null;
          completed_at: string | null;
          reminder_offsets: number[] | null;
          reminder_sent_at: string[];
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          task_id: string;
          date: string;
          time_block: TimeBlockEnum;
          due_time?: string | null;
          completed_at?: string | null;
          reminder_offsets?: number[] | null;
          reminder_sent_at?: string[];
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["task_occurrences"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "task_occurrences_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      habits: {
        Row: {
          id: string;
          name: string;
          time_block: TimeBlockEnum;
          days_of_week: number[];
          color: string | null;
          context: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          time_block: TimeBlockEnum;
          days_of_week?: number[];
          color?: string | null;
          context?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["habits"]["Insert"]>;
        Relationships: [];
      };
      habit_occurrences: {
        Row: {
          id: string;
          habit_id: string;
          date: string;
          completed_at: string | null;
          skipped_at: string | null;
          skip_reason: string | null;
          reminder_offsets: number[] | null;
          reminder_sent_at: string[];
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          habit_id: string;
          date: string;
          completed_at?: string | null;
          skipped_at?: string | null;
          skip_reason?: string | null;
          reminder_offsets?: number[] | null;
          reminder_sent_at?: string[];
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["habit_occurrences"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "habit_occurrences_habit_id_fkey";
            columns: ["habit_id"];
            isOneToOne: false;
            referencedRelation: "habits";
            referencedColumns: ["id"];
          },
        ];
      };
      goals: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          target_date: string | null;
          status: GoalStatusEnum;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          target_date?: string | null;
          status?: GoalStatusEnum;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["goals"]["Insert"]>;
        Relationships: [];
      };
      goal_links: {
        Row: {
          id: string;
          goal_id: string;
          entity_type: GoalEntityTypeEnum;
          entity_id: string;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          goal_id: string;
          entity_type: GoalEntityTypeEnum;
          entity_id: string;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["goal_links"]["Insert"]>;
        Relationships: [];
      };
      relationships: {
        Row: {
          id: string;
          from_type: string;
          from_id: string;
          to_type: string;
          to_id: string;
          label: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          from_type: string;
          from_id: string;
          to_type: string;
          to_id: string;
          label?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["relationships"]["Insert"]>;
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          actor: ActorEnum;
          action: string;
          entity_type: string | null;
          entity_id: string | null;
          summary: string;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor: ActorEnum;
          action: string;
          entity_type?: string | null;
          entity_id?: string | null;
          summary: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["events"]["Insert"]>;
        Relationships: [];
      };
      trash_index: {
        Row: {
          id: string;
          entity_type: string;
          entity_id: string;
          name_snapshot: string;
          original_location: Json | null;
          deleted_by: ActorEnum;
          reason: string | null;
          deleted_at: string;
          purge_at: string | null;
        };
        Insert: {
          id?: string;
          entity_type: string;
          entity_id: string;
          name_snapshot: string;
          original_location?: Json | null;
          deleted_by: ActorEnum;
          reason?: string | null;
          deleted_at?: string;
          purge_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["trash_index"]["Insert"]>;
        Relationships: [];
      };
      memories: {
        Row: {
          id: string;
          category: MemoryCategoryEnum;
          content: string;
          confidence_score: number | null;
          source_summary: string | null;
          learned_from_days: number | null;
          first_learned_at: string;
          last_confirmed_at: string;
          pinned: boolean;
          locked: boolean;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          category: MemoryCategoryEnum;
          content: string;
          confidence_score?: number | null;
          source_summary?: string | null;
          learned_from_days?: number | null;
          first_learned_at?: string;
          last_confirmed_at?: string;
          pinned?: boolean;
          locked?: boolean;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["memories"]["Insert"]>;
        Relationships: [];
      };
      ai_suggestions: {
        Row: {
          id: string;
          type: SuggestionTypeEnum;
          title: string;
          description: string;
          reasoning: Json;
          status: SuggestionStatusEnum;
          related_entity_type: string | null;
          related_entity_id: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          type: SuggestionTypeEnum;
          title: string;
          description: string;
          reasoning: Json;
          status?: SuggestionStatusEnum;
          related_entity_type?: string | null;
          related_entity_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["ai_suggestions"]["Insert"]>;
        Relationships: [];
      };
      reports: {
        Row: {
          id: string;
          type: ReportTypeEnum;
          period_date: string;
          content: Json;
          eod_responses: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          type: ReportTypeEnum;
          period_date: string;
          content: Json;
          eod_responses?: Json | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["reports"]["Insert"]>;
        Relationships: [];
      };
      notification_subscriptions: {
        Row: {
          id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["notification_subscriptions"]["Insert"]>;
        Relationships: [];
      };
      settings: {
        Row: {
          id: boolean;
          pin_hash: string | null;
          pin_enabled: boolean;
          failed_pin_attempts: number;
          pin_locked_until: string | null;
          auto_lock_timeout_minutes: number | null;
          time_block_hours: Json;
          default_reminder_offset: number;
          briefing_style: BriefingStyleEnum;
          quiet_hours: Json;
          notification_priority_default: NotificationPriorityEnum;
          developer_mode: boolean;
          trash_auto_cleanup_days: number | null;
          openrouter_model_id: string | null;
          openrouter_api_key: string | null;
          groq_api_key: string | null;
          vapid_public_key: string | null;
          vapid_private_key: string | null;
          updated_at: string;
        };
        Insert: {
          id?: boolean;
          pin_hash?: string | null;
          pin_enabled?: boolean;
          failed_pin_attempts?: number;
          pin_locked_until?: string | null;
          auto_lock_timeout_minutes?: number | null;
          time_block_hours?: Json;
          default_reminder_offset?: number;
          briefing_style?: BriefingStyleEnum;
          quiet_hours?: Json;
          notification_priority_default?: NotificationPriorityEnum;
          developer_mode?: boolean;
          trash_auto_cleanup_days?: number | null;
          openrouter_model_id?: string | null;
          openrouter_api_key?: string | null;
          groq_api_key?: string | null;
          vapid_public_key?: string | null;
          vapid_private_key?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["settings"]["Insert"]>;
        Relationships: [];
      };
      learning_resources: {
        Row: {
          id: string;
          title: string;
          type: "playlist" | "course" | "paper" | "pdf" | "article" | "book" | "other";
          status: "not_started" | "in_progress" | "completed" | "archived";
          url: string | null;
          description: string | null;
          total_units: number | null;
          total_minutes: number | null;
          target_date: string | null;
          preferred_time_block: TimeBlockEnum;
          task_category_id: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          type?: "playlist" | "course" | "paper" | "pdf" | "article" | "book" | "other";
          status?: "not_started" | "in_progress" | "completed" | "archived";
          url?: string | null;
          description?: string | null;
          total_units?: number | null;
          total_minutes?: number | null;
          target_date?: string | null;
          preferred_time_block?: TimeBlockEnum;
          task_category_id?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["learning_resources"]["Insert"]>;
        Relationships: [];
      };
      course_units: {
        Row: {
          id: string;
          resource_id: string;
          unit_number: number;
          title: string;
          duration_minutes: number | null;
          transcript_summary: string | null;
          status: "not_started" | "in_progress" | "completed";
          scheduled_date: string | null;
          task_id: string | null;
          task_occurrence_id: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          resource_id: string;
          unit_number?: number;
          title: string;
          duration_minutes?: number | null;
          transcript_summary?: string | null;
          status?: "not_started" | "in_progress" | "completed";
          scheduled_date?: string | null;
          task_id?: string | null;
          task_occurrence_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["course_units"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      ensure_habit_occurrences: {
        Args: {
          p_habit_ids: string[];
          p_date: string;
        };
        Returns: undefined;
      };
      soft_delete_entity: {
        Args: {
          p_table: string;
          p_id: string;
          p_entity_type: string;
          p_name_snapshot: string;
          p_original_location: Json | null;
          p_deleted_by: ActorEnum;
          p_reason: string | null;
          p_purge_at: string | null;
        };
        Returns: string;
      };
      restore_entity: {
        Args: { p_trash_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      priority_enum: PriorityEnum;
      time_block_enum: TimeBlockEnum;
      course_unit_type_enum: CourseUnitTypeEnum;
      created_by_enum: CreatedByEnum;
      attachment_type_enum: AttachmentTypeEnum;
      actor_enum: ActorEnum;
      goal_status_enum: GoalStatusEnum;
      goal_entity_type_enum: GoalEntityTypeEnum;
      memory_category_enum: MemoryCategoryEnum;
      suggestion_type_enum: SuggestionTypeEnum;
      suggestion_status_enum: SuggestionStatusEnum;
      report_type_enum: ReportTypeEnum;
      briefing_style_enum: BriefingStyleEnum;
      notification_priority_enum: NotificationPriorityEnum;
    };
  };
}
