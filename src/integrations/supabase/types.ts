export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activity_events: {
        Row: {
          actor_id: string | null
          actor_role: string | null
          cohort_id: string | null
          created_at: string
          day: string
          id: string
          kind: string
          portal: string | null
          subject: string
          subject_id: string | null
        }
        Insert: {
          actor_id?: string | null
          actor_role?: string | null
          cohort_id?: string | null
          created_at?: string
          day?: string
          id?: string
          kind: string
          portal?: string | null
          subject: string
          subject_id?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_role?: string | null
          cohort_id?: string | null
          created_at?: string
          day?: string
          id?: string
          kind?: string
          portal?: string | null
          subject?: string
          subject_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "activity_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_events_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_insights: {
        Row: {
          body: string
          created_at: string
          id: string
          model: string | null
          provider: string | null
          scope: string
          scope_key: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          model?: string | null
          provider?: string | null
          scope: string
          scope_key: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          model?: string | null
          provider?: string | null
          scope?: string
          scope_key?: string
        }
        Relationships: []
      }
      ai_model_usage: {
        Row: {
          calls: number
          day: string
          failures: number
          provider_id: string
        }
        Insert: {
          calls?: number
          day: string
          failures?: number
          provider_id: string
        }
        Update: {
          calls?: number
          day?: string
          failures?: number
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_model_usage_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "ai_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_private_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      ai_providers: {
        Row: {
          api_key: string | null
          base_url: string | null
          created_at: string
          daily_limit: number | null
          enabled: boolean
          id: string
          last_error: string | null
          last_used_at: string | null
          model: string
          position: number
          provider: string
          updated_at: string
        }
        Insert: {
          api_key?: string | null
          base_url?: string | null
          created_at?: string
          daily_limit?: number | null
          enabled?: boolean
          id?: string
          last_error?: string | null
          last_used_at?: string | null
          model?: string
          position?: number
          provider: string
          updated_at?: string
        }
        Update: {
          api_key?: string | null
          base_url?: string | null
          created_at?: string
          daily_limit?: number | null
          enabled?: boolean
          id?: string
          last_error?: string | null
          last_used_at?: string | null
          model?: string
          position?: number
          provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_summaries: {
        Row: {
          body: string
          created_at: string
          id: string
          model: string | null
          provider: string | null
          scope: string
          scope_key: string
          student_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          model?: string | null
          provider?: string | null
          scope: string
          scope_key: string
          student_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          model?: string | null
          provider?: string | null
          scope?: string
          scope_key?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_summaries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_summaries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          calls: number
          day: string
          feature: string
          id: string
          user_id: string
        }
        Insert: {
          calls?: number
          day?: string
          feature: string
          id?: string
          user_id: string
        }
        Update: {
          calls?: number
          day?: string
          feature?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "ai_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      alumni_profiles: {
        Row: {
          location: string | null
          serving_as: string | null
          serving_at: string | null
          student_id: string
          updated_at: string
        }
        Insert: {
          location?: string | null
          serving_as?: string | null
          serving_at?: string | null
          student_id: string
          updated_at?: string
        }
        Update: {
          location?: string | null
          serving_as?: string | null
          serving_at?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alumni_profiles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumni_profiles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      alumni_testimonies: {
        Row: {
          body: string
          created_at: string
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          student_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alumni_testimonies_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumni_testimonies_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          body: string
          category: string | null
          cohort_id: string | null
          created_at: string | null
          created_by: string | null
          id: string
          is_published: boolean | null
          published_at: string | null
          send_to_whatsapp: boolean
          target_audience: string | null
          target_cohort_id: string | null
          title: string
          whatsapp_sent_at: string | null
        }
        Insert: {
          body: string
          category?: string | null
          cohort_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_published?: boolean | null
          published_at?: string | null
          send_to_whatsapp?: boolean
          target_audience?: string | null
          target_cohort_id?: string | null
          title: string
          whatsapp_sent_at?: string | null
        }
        Update: {
          body?: string
          category?: string | null
          cohort_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_published?: boolean | null
          published_at?: string | null
          send_to_whatsapp?: boolean
          target_audience?: string | null
          target_cohort_id?: string | null
          title?: string
          whatsapp_sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcements_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_target_cohort_id_fkey"
            columns: ["target_cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      assignment_submissions: {
        Row: {
          assignment_id: string
          feedback: string | null
          file_url: string | null
          grade: number | null
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          storage_path: string | null
          storage_provider: string | null
          student_id: string
          submission_text: string | null
          submitted_at: string | null
        }
        Insert: {
          assignment_id: string
          feedback?: string | null
          file_url?: string | null
          grade?: number | null
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          storage_path?: string | null
          storage_provider?: string | null
          student_id: string
          submission_text?: string | null
          submitted_at?: string | null
        }
        Update: {
          assignment_id?: string
          feedback?: string | null
          file_url?: string | null
          grade?: number | null
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          storage_path?: string | null
          storage_provider?: string | null
          student_id?: string
          submission_text?: string | null
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignment_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          category: string
          cohort_id: string
          course_id: string
          created_at: string | null
          created_by: string | null
          description: string | null
          due_date: string | null
          exam_id: string | null
          id: string
          is_manual_record: boolean
          max_points: number
          passing_score: number | null
          title: string
          whatsapp_sent_at: string | null
        }
        Insert: {
          category?: string
          cohort_id: string
          course_id: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          exam_id?: string | null
          id?: string
          is_manual_record?: boolean
          max_points?: number
          passing_score?: number | null
          title: string
          whatsapp_sent_at?: string | null
        }
        Update: {
          category?: string
          cohort_id?: string
          course_id?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          exam_id?: string | null
          id?: string
          is_manual_record?: boolean
          max_points?: number
          passing_score?: number | null
          title?: string
          whatsapp_sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          check_in_time: string | null
          id: string
          is_verified: boolean | null
          marked_at: string | null
          marked_by: string | null
          schedule_id: string
          status: string
          student_id: string
          subject_name: string | null
        }
        Insert: {
          check_in_time?: string | null
          id?: string
          is_verified?: boolean | null
          marked_at?: string | null
          marked_by?: string | null
          schedule_id: string
          status?: string
          student_id: string
          subject_name?: string | null
        }
        Update: {
          check_in_time?: string | null
          id?: string
          is_verified?: boolean | null
          marked_at?: string | null
          marked_by?: string | null
          schedule_id?: string
          status?: string
          student_id?: string
          subject_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "schedule"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          actor_role: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json | null
          new_values: Json | null
          old_values: Json | null
          summary: string | null
        }
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          summary?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          summary?: string | null
        }
        Relationships: []
      }
      certificates: {
        Row: {
          cohort_id: string | null
          id: string
          issued_at: string
          issued_by: string | null
          revoke_reason: string | null
          revoked_at: string | null
          serial: string
          student_code_at_issue: string | null
          student_id: string
        }
        Insert: {
          cohort_id?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          revoke_reason?: string | null
          revoked_at?: string | null
          serial?: string
          student_code_at_issue?: string | null
          student_id: string
        }
        Update: {
          cohort_id?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          revoke_reason?: string | null
          revoked_at?: string | null
          serial?: string
          student_code_at_issue?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "certificates_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_certificate_settings: {
        Row: {
          cohort_id: string
          layout: Json | null
          signatories: Json
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          cohort_id: string
          layout?: Json | null
          signatories?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cohort_id?: string
          layout?: Json | null
          signatories?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cohort_certificate_settings_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: true
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_certificate_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "cohort_certificate_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cohorts: {
        Row: {
          certificate_text_main: string | null
          certificate_text_sub: string | null
          created_at: string | null
          created_by: string | null
          end_date: string
          graduation_date: string | null
          id: string
          is_active: boolean | null
          name: string
          project_group_max: number
          project_scoring_mode: string
          project_weight: number
          service_hours_required: number | null
          start_date: string
        }
        Insert: {
          certificate_text_main?: string | null
          certificate_text_sub?: string | null
          created_at?: string | null
          created_by?: string | null
          end_date: string
          graduation_date?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          project_group_max?: number
          project_scoring_mode?: string
          project_weight?: number
          service_hours_required?: number | null
          start_date: string
        }
        Update: {
          certificate_text_main?: string | null
          certificate_text_sub?: string | null
          created_at?: string | null
          created_by?: string | null
          end_date?: string
          graduation_date?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          project_group_max?: number
          project_scoring_mode?: string
          project_weight?: number
          service_hours_required?: number | null
          start_date?: string
        }
        Relationships: []
      }
      course_answers: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          question_id: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          question_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_answers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "course_answers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "course_question_feed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "course_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_cohorts: {
        Row: {
          cohort_id: string
          course_id: string
          created_at: string | null
          id: string
          is_completed: boolean | null
          lecturer: string | null
          semester: number | null
          start_date: string | null
        }
        Insert: {
          cohort_id: string
          course_id: string
          created_at?: string | null
          id?: string
          is_completed?: boolean | null
          lecturer?: string | null
          semester?: number | null
          start_date?: string | null
        }
        Update: {
          cohort_id?: string
          course_id?: string
          created_at?: string | null
          id?: string
          is_completed?: boolean | null
          lecturer?: string | null
          semester?: number | null
          start_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_cohorts_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_cohorts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_feedback: {
        Row: {
          course_id: string
          created_at: string
          id: string
          improve: string | null
          liked: string | null
          rating_content: number
          rating_materials: number
          rating_overall: number
          rating_teaching: number
          student_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          improve?: string | null
          liked?: string | null
          rating_content: number
          rating_materials: number
          rating_overall: number
          rating_teaching: number
          student_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          improve?: string | null
          liked?: string | null
          rating_content?: number
          rating_materials?: number
          rating_overall?: number
          rating_teaching?: number
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_feedback_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_feedback_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_feedback_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      course_materials: {
        Row: {
          ai_description_written_at: string | null
          ai_excerpt: string | null
          ai_text: string | null
          cohort_id: string
          course_id: string
          created_at: string | null
          description: string | null
          file_type: string | null
          file_url: string | null
          id: string
          is_paid: boolean | null
          is_pinned: boolean | null
          learning_modes: string[]
          material_type: string | null
          storage_path: string | null
          storage_provider: string | null
          tags: string[]
          title: string
          uploaded_by: string | null
          whatsapp_sent_at: string | null
        }
        Insert: {
          ai_description_written_at?: string | null
          ai_excerpt?: string | null
          ai_text?: string | null
          cohort_id: string
          course_id: string
          created_at?: string | null
          description?: string | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          is_paid?: boolean | null
          is_pinned?: boolean | null
          learning_modes?: string[]
          material_type?: string | null
          storage_path?: string | null
          storage_provider?: string | null
          tags?: string[]
          title: string
          uploaded_by?: string | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          ai_description_written_at?: string | null
          ai_excerpt?: string | null
          ai_text?: string | null
          cohort_id?: string
          course_id?: string
          created_at?: string | null
          description?: string | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          is_paid?: boolean | null
          is_pinned?: boolean | null
          learning_modes?: string[]
          material_type?: string | null
          storage_path?: string | null
          storage_provider?: string | null
          tags?: string[]
          title?: string
          uploaded_by?: string | null
          whatsapp_sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_materials_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "course_materials_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_questions: {
        Row: {
          author_id: string
          body: string
          course_id: string
          created_at: string
          id: string
          is_resolved: boolean
          last_activity_at: string
          title: string
        }
        Insert: {
          author_id: string
          body?: string
          course_id: string
          created_at?: string
          id?: string
          is_resolved?: boolean
          last_activity_at?: string
          title: string
        }
        Update: {
          author_id?: string
          body?: string
          course_id?: string
          created_at?: string
          id?: string
          is_resolved?: boolean
          last_activity_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_questions_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "course_questions_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_questions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string
          cohort_id: string | null
          created_at: string | null
          description: string | null
          feedback_open: boolean
          id: string
          is_completed: boolean | null
          lecturer: string | null
          semester: number
          start_date: string | null
          title: string
        }
        Insert: {
          code: string
          cohort_id?: string | null
          created_at?: string | null
          description?: string | null
          feedback_open?: boolean
          id?: string
          is_completed?: boolean | null
          lecturer?: string | null
          semester?: number
          start_date?: string | null
          title: string
        }
        Update: {
          code?: string
          cohort_id?: string | null
          created_at?: string | null
          description?: string | null
          feedback_open?: boolean
          id?: string
          is_completed?: boolean | null
          lecturer?: string | null
          semester?: number
          start_date?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      email_queue: {
        Row: {
          created_at: string | null
          id: string
          payload: Json
          status: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          payload: Json
          status?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          payload?: Json
          status?: string | null
        }
        Relationships: []
      }
      email_send_history: {
        Row: {
          attempts: number
          created_at: string
          email_type: string
          error_message: string | null
          id: string
          idempotency_key: string | null
          metadata: Json | null
          recipient_email: string
          resend_message_id: string | null
          status: string
          student_id: string | null
          trigger_source: string
          triggered_by: string | null
          triggered_by_email: string | null
          updated_at: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          email_type: string
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json | null
          recipient_email: string
          resend_message_id?: string | null
          status?: string
          student_id?: string | null
          trigger_source?: string
          triggered_by?: string | null
          triggered_by_email?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          email_type?: string
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json | null
          recipient_email?: string
          resend_message_id?: string | null
          status?: string
          student_id?: string | null
          trigger_source?: string
          triggered_by?: string | null
          triggered_by_email?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      exam_access_events: {
        Row: {
          detail: string | null
          event: string
          exam_id: string | null
          id: string
          occurred_at: string
          source: string
          student_id: string | null
          user_agent: string | null
        }
        Insert: {
          detail?: string | null
          event: string
          exam_id?: string | null
          id?: string
          occurred_at?: string
          source?: string
          student_id?: string | null
          user_agent?: string | null
        }
        Update: {
          detail?: string | null
          event?: string
          exam_id?: string | null
          id?: string
          occurred_at?: string
          source?: string
          student_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_access_events_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_access_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_access_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_answers: {
        Row: {
          ai_marked_at: string | null
          ai_suggested_feedback: string | null
          ai_suggested_points: number | null
          answer: Json | null
          attempt_id: string
          autosaved_at: string
          id: string
          is_correct: boolean | null
          manual_feedback: string | null
          points_awarded: number | null
          question_id: string
          time_spent_seconds: number
        }
        Insert: {
          ai_marked_at?: string | null
          ai_suggested_feedback?: string | null
          ai_suggested_points?: number | null
          answer?: Json | null
          attempt_id: string
          autosaved_at?: string
          id?: string
          is_correct?: boolean | null
          manual_feedback?: string | null
          points_awarded?: number | null
          question_id: string
          time_spent_seconds?: number
        }
        Update: {
          ai_marked_at?: string | null
          ai_suggested_feedback?: string | null
          ai_suggested_points?: number | null
          answer?: Json | null
          attempt_id?: string
          autosaved_at?: string
          id?: string
          is_correct?: boolean | null
          manual_feedback?: string | null
          points_awarded?: number | null
          question_id?: string
          time_spent_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_answers_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "exam_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "exam_question_paper"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "question_bank"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_attempts: {
        Row: {
          active_session_id: string | null
          auto_submitted: boolean
          browser_install_id: string | null
          created_at: string
          device_fingerprint: string | null
          duration_used_seconds: number
          exam_id: string
          fullscreen_exits: number
          graded_at: string | null
          graded_by: string | null
          id: string
          ip_address: string | null
          last_heartbeat_at: string | null
          manual_score_override: number | null
          max_points: number | null
          option_orders: Json
          question_order: Json
          regrade_history: Json
          score: number | null
          server_deadline_at: string
          started_at: string
          status: string
          student_id: string
          submission_reason: string | null
          submitted_at: string | null
          suspicious_events: Json
          tab_switch_count: number
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          active_session_id?: string | null
          auto_submitted?: boolean
          browser_install_id?: string | null
          created_at?: string
          device_fingerprint?: string | null
          duration_used_seconds?: number
          exam_id: string
          fullscreen_exits?: number
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          ip_address?: string | null
          last_heartbeat_at?: string | null
          manual_score_override?: number | null
          max_points?: number | null
          option_orders?: Json
          question_order?: Json
          regrade_history?: Json
          score?: number | null
          server_deadline_at: string
          started_at?: string
          status?: string
          student_id: string
          submission_reason?: string | null
          submitted_at?: string | null
          suspicious_events?: Json
          tab_switch_count?: number
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          active_session_id?: string | null
          auto_submitted?: boolean
          browser_install_id?: string | null
          created_at?: string
          device_fingerprint?: string | null
          duration_used_seconds?: number
          exam_id?: string
          fullscreen_exits?: number
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          ip_address?: string | null
          last_heartbeat_at?: string | null
          manual_score_override?: number | null
          max_points?: number | null
          option_orders?: Json
          question_order?: Json
          regrade_history?: Json
          score?: number | null
          server_deadline_at?: string
          started_at?: string
          status?: string
          student_id?: string
          submission_reason?: string | null
          submitted_at?: string | null
          suspicious_events?: Json
          tab_switch_count?: number
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_audio_clips: {
        Row: {
          attempt_id: string
          bytes: number | null
          duration_seconds: number | null
          exam_id: string
          flagged: boolean
          id: string
          mime_type: string | null
          notes: string | null
          recorded_at: string
          storage_path: string
          storage_provider: string | null
          student_id: string
        }
        Insert: {
          attempt_id: string
          bytes?: number | null
          duration_seconds?: number | null
          exam_id: string
          flagged?: boolean
          id?: string
          mime_type?: string | null
          notes?: string | null
          recorded_at?: string
          storage_path: string
          storage_provider?: string | null
          student_id: string
        }
        Update: {
          attempt_id?: string
          bytes?: number | null
          duration_seconds?: number | null
          exam_id?: string
          flagged?: boolean
          id?: string
          mime_type?: string | null
          notes?: string | null
          recorded_at?: string
          storage_path?: string
          storage_provider?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_audio_clips_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "exam_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_audio_clips_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_audio_clips_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_audio_clips_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_events: {
        Row: {
          attempt_id: string
          event_data: Json | null
          event_type: string
          id: string
          occurred_at: string
        }
        Insert: {
          attempt_id: string
          event_data?: Json | null
          event_type: string
          id?: string
          occurred_at?: string
        }
        Update: {
          attempt_id?: string
          event_data?: Json | null
          event_type?: string
          id?: string
          occurred_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_events_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "exam_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_questions: {
        Row: {
          created_at: string
          display_order: number
          exam_id: string
          id: string
          points_override: number | null
          question_id: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          exam_id: string
          id?: string
          points_override?: number | null
          question_id: string
        }
        Update: {
          created_at?: string
          display_order?: number
          exam_id?: string
          id?: string
          points_override?: number | null
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "exam_question_paper"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "question_bank"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_snapshots: {
        Row: {
          attempt_id: string
          captured_at: string
          exam_id: string
          flagged: boolean
          id: string
          notes: string | null
          storage_path: string
          storage_provider: string | null
          student_id: string
        }
        Insert: {
          attempt_id: string
          captured_at?: string
          exam_id: string
          flagged?: boolean
          id?: string
          notes?: string | null
          storage_path: string
          storage_provider?: string | null
          student_id: string
        }
        Update: {
          attempt_id?: string
          captured_at?: string
          exam_id?: string
          flagged?: boolean
          id?: string
          notes?: string | null
          storage_path?: string
          storage_provider?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_snapshots_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "exam_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_snapshots_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_snapshots_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_snapshots_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_window_overrides: {
        Row: {
          created_at: string
          end_at: string | null
          exam_id: string
          granted_by: string | null
          id: string
          reason: string | null
          start_at: string | null
          student_id: string
        }
        Insert: {
          created_at?: string
          end_at?: string | null
          exam_id: string
          granted_by?: string | null
          id?: string
          reason?: string | null
          start_at?: string | null
          student_id: string
        }
        Update: {
          created_at?: string
          end_at?: string | null
          exam_id?: string
          granted_by?: string | null
          id?: string
          reason?: string | null
          start_at?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_window_overrides_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_window_overrides_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "exam_window_overrides_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_window_overrides_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_window_overrides_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          allow_late_entry: boolean
          allow_mobile: boolean
          assessment_type: string
          audio_clip_seconds: number
          autosave_interval_seconds: number
          block_shortcuts: boolean
          cohort_id: string
          count_best_n: number | null
          course_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          duration_minutes: number
          enable_audio_proctoring: boolean
          enable_webcam_proctoring: boolean
          end_at: string
          enforce_fullscreen: boolean
          id: string
          instructions: string
          late_entry_cutoff_minutes: number | null
          locked_at: string | null
          max_fullscreen_exits: number
          max_tab_switches: number
          passing_score: number
          questions_per_attempt: number | null
          randomize_options: boolean
          randomize_questions: boolean
          results_released: boolean
          show_correct_answers: boolean
          snapshot_interval_seconds: number
          start_at: string
          status: string
          target_audience: string
          target_languages: string[] | null
          target_learning_modes: string[] | null
          target_student_ids: string[] | null
          title: string
          total_points: number
          updated_at: string
          whatsapp_missed_swept_at: string | null
          whatsapp_published_at: string | null
          whatsapp_reminded_at: string | null
        }
        Insert: {
          allow_late_entry?: boolean
          allow_mobile?: boolean
          assessment_type?: string
          audio_clip_seconds?: number
          autosave_interval_seconds?: number
          block_shortcuts?: boolean
          cohort_id: string
          count_best_n?: number | null
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number
          enable_audio_proctoring?: boolean
          enable_webcam_proctoring?: boolean
          end_at: string
          enforce_fullscreen?: boolean
          id?: string
          instructions?: string
          late_entry_cutoff_minutes?: number | null
          locked_at?: string | null
          max_fullscreen_exits?: number
          max_tab_switches?: number
          passing_score?: number
          questions_per_attempt?: number | null
          randomize_options?: boolean
          randomize_questions?: boolean
          results_released?: boolean
          show_correct_answers?: boolean
          snapshot_interval_seconds?: number
          start_at: string
          status?: string
          target_audience?: string
          target_languages?: string[] | null
          target_learning_modes?: string[] | null
          target_student_ids?: string[] | null
          title: string
          total_points?: number
          updated_at?: string
          whatsapp_missed_swept_at?: string | null
          whatsapp_published_at?: string | null
          whatsapp_reminded_at?: string | null
        }
        Update: {
          allow_late_entry?: boolean
          allow_mobile?: boolean
          assessment_type?: string
          audio_clip_seconds?: number
          autosave_interval_seconds?: number
          block_shortcuts?: boolean
          cohort_id?: string
          count_best_n?: number | null
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number
          enable_audio_proctoring?: boolean
          enable_webcam_proctoring?: boolean
          end_at?: string
          enforce_fullscreen?: boolean
          id?: string
          instructions?: string
          late_entry_cutoff_minutes?: number | null
          locked_at?: string | null
          max_fullscreen_exits?: number
          max_tab_switches?: number
          passing_score?: number
          questions_per_attempt?: number | null
          randomize_options?: boolean
          randomize_questions?: boolean
          results_released?: boolean
          show_correct_answers?: boolean
          snapshot_interval_seconds?: number
          start_at?: string
          status?: string
          target_audience?: string
          target_languages?: string[] | null
          target_learning_modes?: string[] | null
          target_student_ids?: string[] | null
          title?: string
          total_points?: number
          updated_at?: string
          whatsapp_missed_swept_at?: string | null
          whatsapp_published_at?: string | null
          whatsapp_reminded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exams_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      live_broadcasts: {
        Row: {
          broadcast_id: string
          copy_attempts: number
          copy_error: string | null
          copy_locked_until: string | null
          copy_state: Json | null
          created_at: string
          duration: string | null
          ended_at: string | null
          custom_title: string | null
          hidden_at: string | null
          live_notified_at: string | null
          replay_notified_at: string | null
          size_bytes: number | null
          source_audio_url: string | null
          started_at: string | null
          storage_path: string | null
          title: string | null
          whatsapp_sent_at: string | null
        }
        Insert: {
          broadcast_id: string
          copy_attempts?: number
          copy_error?: string | null
          copy_locked_until?: string | null
          copy_state?: Json | null
          created_at?: string
          duration?: string | null
          ended_at?: string | null
          custom_title?: string | null
          hidden_at?: string | null
          live_notified_at?: string | null
          replay_notified_at?: string | null
          size_bytes?: number | null
          source_audio_url?: string | null
          started_at?: string | null
          storage_path?: string | null
          title?: string | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          broadcast_id?: string
          copy_attempts?: number
          copy_error?: string | null
          copy_locked_until?: string | null
          copy_state?: Json | null
          created_at?: string
          duration?: string | null
          ended_at?: string | null
          custom_title?: string | null
          hidden_at?: string | null
          live_notified_at?: string | null
          replay_notified_at?: string | null
          size_bytes?: number | null
          source_audio_url?: string | null
          started_at?: string | null
          storage_path?: string | null
          title?: string | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      faculty_members: {
        Row: {
          bio: string
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          photo_url: string | null
          title: string
          updated_at: string
        }
        Insert: {
          bio?: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          photo_url?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          bio?: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          photo_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      fee_structures: {
        Row: {
          amount: number
          cohort_id: string | null
          created_at: string | null
          fee_name: string
          id: string
          learning_modes: string[]
        }
        Insert: {
          amount?: number
          cohort_id?: string | null
          created_at?: string | null
          fee_name: string
          id?: string
          learning_modes?: string[]
        }
        Update: {
          amount?: number
          cohort_id?: string | null
          created_at?: string | null
          fee_name?: string
          id?: string
          learning_modes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "fee_structures_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          cohort_id: string | null
          created_at: string
          description: string | null
          id: string
          recorded_by: string | null
          spent_on: string
          updated_at: string
        }
        Insert: {
          amount: number
          category: string
          cohort_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          recorded_by?: string | null
          spent_on?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          cohort_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          recorded_by?: string | null
          spent_on?: string
          updated_at?: string
        }
        Relationships: []
      }
      fees: {
        Row: {
          adjusted_by: string | null
          amount_due: number | null
          amount_paid: number | null
          cohort_id: string | null
          created_at: string | null
          fee_type: string
          id: string
          notes: string | null
          payment_date: string | null
          payment_method: string | null
          payment_status: string | null
          recorded_by: string | null
          student_id: string
          waive_reason: string | null
          waived: boolean | null
        }
        Insert: {
          adjusted_by?: string | null
          amount_due?: number | null
          amount_paid?: number | null
          cohort_id?: string | null
          created_at?: string | null
          fee_type: string
          id?: string
          notes?: string | null
          payment_date?: string | null
          payment_method?: string | null
          payment_status?: string | null
          recorded_by?: string | null
          student_id: string
          waive_reason?: string | null
          waived?: boolean | null
        }
        Update: {
          adjusted_by?: string | null
          amount_due?: number | null
          amount_paid?: number | null
          cohort_id?: string | null
          created_at?: string | null
          fee_type?: string
          id?: string
          notes?: string | null
          payment_date?: string | null
          payment_method?: string | null
          payment_status?: string | null
          recorded_by?: string | null
          student_id?: string
          waive_reason?: string | null
          waived?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "fees_adjusted_by_fkey"
            columns: ["adjusted_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "fees_adjusted_by_fkey"
            columns: ["adjusted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fees_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fees_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "fees_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fees_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fees_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      mailboxes: {
        Row: {
          address: string
          created_at: string
          created_by: string | null
          credentials_emailed_at: string | null
          credentials_whatsapp_at: string | null
          domain: string
          holder_email: string | null
          holder_name: string | null
          holder_phone: string | null
          holder_whatsapp_jid: string | null
          id: string
          is_server_admin: boolean
          local_part: string
          password_reset_at: string | null
          profile_id: string | null
          quota_bytes: number | null
          removed_at: string | null
          stalwart_account_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          address?: never
          created_at?: string
          created_by?: string | null
          credentials_emailed_at?: string | null
          credentials_whatsapp_at?: string | null
          domain?: string
          holder_email?: string | null
          holder_name?: string | null
          holder_phone?: string | null
          holder_whatsapp_jid?: never
          id?: string
          is_server_admin?: boolean
          local_part: string
          password_reset_at?: string | null
          profile_id?: string | null
          quota_bytes?: number | null
          removed_at?: string | null
          stalwart_account_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address?: never
          created_at?: string
          created_by?: string | null
          credentials_emailed_at?: string | null
          credentials_whatsapp_at?: string | null
          domain?: string
          holder_email?: string | null
          holder_name?: string | null
          holder_phone?: string | null
          holder_whatsapp_jid?: never
          id?: string
          is_server_admin?: boolean
          local_part?: string
          password_reset_at?: string | null
          profile_id?: string | null
          quota_bytes?: number | null
          removed_at?: string | null
          stalwart_account_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mailboxes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mailboxes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          is_read: boolean
          link: string | null
          pushed_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          pushed_at?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          pushed_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          admin_notes: string | null
          amount_paid: number
          covered_by_payment_id: string | null
          created_at: string | null
          fee_id: string | null
          id: string
          idempotency_key: string | null
          is_manual_record: boolean
          payment_date: string | null
          payment_proof_url: string | null
          payment_type: string | null
          status: string | null
          storage_path: string | null
          storage_provider: string | null
          student_fee_id: string | null
          student_id: string | null
        }
        Insert: {
          admin_notes?: string | null
          amount_paid?: number
          covered_by_payment_id?: string | null
          created_at?: string | null
          fee_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_manual_record?: boolean
          payment_date?: string | null
          payment_proof_url?: string | null
          payment_type?: string | null
          status?: string | null
          storage_path?: string | null
          storage_provider?: string | null
          student_fee_id?: string | null
          student_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          amount_paid?: number
          covered_by_payment_id?: string | null
          created_at?: string | null
          fee_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_manual_record?: boolean
          payment_date?: string | null
          payment_proof_url?: string | null
          payment_type?: string | null
          status?: string | null
          storage_path?: string | null
          storage_provider?: string | null
          student_fee_id?: string | null
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_covered_by_payment_id_fkey"
            columns: ["covered_by_payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_fee_id_fkey"
            columns: ["fee_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_student_fee_id_fkey"
            columns: ["student_fee_id"]
            isOneToOne: false
            referencedRelation: "fees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_questions: {
        Row: {
          ai_generated: boolean
          archived: boolean
          cohort_id: string | null
          correct_answer: Json | null
          course_id: string
          created_at: string
          created_by: string | null
          explanation: string | null
          id: string
          options: Json | null
          points: number
          question_text: string
          question_type: string
          source_material_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          ai_generated?: boolean
          archived?: boolean
          cohort_id?: string | null
          correct_answer?: Json | null
          course_id: string
          created_at?: string
          created_by?: string | null
          explanation?: string | null
          id?: string
          options?: Json | null
          points?: number
          question_text: string
          question_type: string
          source_material_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          ai_generated?: boolean
          archived?: boolean
          cohort_id?: string | null
          correct_answer?: Json | null
          course_id?: string
          created_at?: string
          created_by?: string | null
          explanation?: string | null
          id?: string
          options?: Json | null
          points?: number
          question_text?: string
          question_type?: string
          source_material_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_questions_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_questions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_questions_source_material_id_fkey"
            columns: ["source_material_id"]
            isOneToOne: false
            referencedRelation: "course_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_sessions: {
        Row: {
          answers: Json
          completed_at: string | null
          course_id: string | null
          created_at: string
          id: string
          question_ids: Json
          student_id: string
        }
        Insert: {
          answers?: Json
          completed_at?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          question_ids?: Json
          student_id: string
        }
        Update: {
          answers?: Json
          completed_at?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          question_ids?: Json
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          email: string
          first_name: string | null
          id: string
          last_name: string | null
          middle_name: string | null
          phone: string | null
          phone_number: string | null
          profile_nudged_at: string | null
          promoted_at: string | null
          promoted_by: string | null
          role: string
          whatsapp_jid: string | null
          whatsapp_lid: string | null
          whatsapp_number_asked_at: string | null
          whatsapp_number_issue: string | null
          whatsapp_opted_in_at: string | null
          whatsapp_opted_out_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email: string
          first_name?: string | null
          id: string
          last_name?: string | null
          middle_name?: string | null
          phone?: string | null
          phone_number?: string | null
          profile_nudged_at?: string | null
          promoted_at?: string | null
          promoted_by?: string | null
          role?: string
          whatsapp_jid?: string | null
          whatsapp_lid?: string | null
          whatsapp_number_asked_at?: string | null
          whatsapp_number_issue?: string | null
          whatsapp_opted_in_at?: string | null
          whatsapp_opted_out_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          middle_name?: string | null
          phone?: string | null
          phone_number?: string | null
          profile_nudged_at?: string | null
          promoted_at?: string | null
          promoted_by?: string | null
          role?: string
          whatsapp_jid?: string | null
          whatsapp_lid?: string | null
          whatsapp_number_asked_at?: string | null
          whatsapp_number_issue?: string | null
          whatsapp_opted_in_at?: string | null
          whatsapp_opted_out_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_promoted_by_fkey"
            columns: ["promoted_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "profiles_promoted_by_fkey"
            columns: ["promoted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_archive_entries: {
        Row: {
          abstract: string
          added_by: string | null
          authors: string
          cohort_label: string | null
          created_at: string
          file_name: string | null
          file_path: string | null
          id: string
          title: string
          year: number | null
        }
        Insert: {
          abstract?: string
          added_by?: string | null
          authors: string
          cohort_label?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          id?: string
          title: string
          year?: number | null
        }
        Update: {
          abstract?: string
          added_by?: string | null
          authors?: string
          cohort_label?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          id?: string
          title?: string
          year?: number | null
        }
        Relationships: []
      }
      project_members: {
        Row: {
          active: boolean
          added_at: string
          final_score: number | null
          project_id: string
          student_id: string
        }
        Insert: {
          active?: boolean
          added_at?: string
          final_score?: number | null
          project_id: string
          student_id: string
        }
        Update: {
          active?: boolean
          added_at?: string
          final_score?: number | null
          project_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project_trash"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      project_panel: {
        Row: {
          member_id: string
          project_id: string
        }
        Insert: {
          member_id: string
          project_id: string
        }
        Update: {
          member_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_panel_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "project_panel_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_panel_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_panel_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project_trash"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_panel_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_rubric_criteria: {
        Row: {
          cohort_id: string
          created_at: string
          id: string
          label: string
          max_marks: number
          position: number
        }
        Insert: {
          cohort_id: string
          created_at?: string
          id?: string
          label: string
          max_marks: number
          position?: number
        }
        Update: {
          cohort_id?: string
          created_at?: string
          id?: string
          label?: string
          max_marks?: number
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_rubric_criteria_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      project_scores: {
        Row: {
          comment: string | null
          id: string
          member_id: string
          out_of: number
          project_id: string
          scores: Json
          student_id: string | null
          total: number
          updated_at: string
        }
        Insert: {
          comment?: string | null
          id?: string
          member_id: string
          out_of?: number
          project_id: string
          scores?: Json
          student_id?: string | null
          total: number
          updated_at?: string
        }
        Update: {
          comment?: string | null
          id?: string
          member_id?: string
          out_of?: number
          project_id?: string
          scores?: Json
          student_id?: string | null
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_scores_project_id_member_id_fkey"
            columns: ["project_id", "member_id"]
            isOneToOne: false
            referencedRelation: "project_panel"
            referencedColumns: ["project_id", "member_id"]
          },
          {
            foreignKeyName: "project_scores_student_fkey"
            columns: ["project_id", "student_id"]
            isOneToOne: false
            referencedRelation: "project_members"
            referencedColumns: ["project_id", "student_id"]
          },
        ]
      }
      project_stages: {
        Row: {
          cohort_id: string
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          position: number
          title: string
        }
        Insert: {
          cohort_id: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          position?: number
          title: string
        }
        Update: {
          cohort_id?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_stages_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      project_submissions: {
        Row: {
          feedback: string | null
          file_name: string
          file_path: string
          id: string
          kind: string
          note: string | null
          project_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          stage_id: string | null
          status: string
          submitted_at: string
        }
        Insert: {
          feedback?: string | null
          file_name: string
          file_path: string
          id?: string
          kind?: string
          note?: string | null
          project_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          stage_id?: string | null
          status?: string
          submitted_at?: string
        }
        Update: {
          feedback?: string | null
          file_name?: string
          file_path?: string
          id?: string
          kind?: string
          note?: string | null
          project_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          stage_id?: string | null
          status?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_submissions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_submissions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project_trash"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_submissions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_submissions_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "project_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          abstract: string
          created_at: string
          defence_at: string | null
          defence_reminded_at: string | null
          defence_venue: string | null
          deleted_at: string | null
          deleted_by: string | null
          final_approved_at: string | null
          final_score: number | null
          id: string
          individual_weight: number
          is_group: boolean
          members_locked: boolean
          outcome: string | null
          outcome_at: string | null
          outcome_note: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scoring_mode: string | null
          status: string
          student_id: string
          supervisor_id: string | null
          title: string
          topic_source: string
          updated_at: string
        }
        Insert: {
          abstract?: string
          created_at?: string
          defence_at?: string | null
          defence_reminded_at?: string | null
          defence_venue?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          final_approved_at?: string | null
          final_score?: number | null
          id?: string
          individual_weight?: number
          is_group?: boolean
          members_locked?: boolean
          outcome?: string | null
          outcome_at?: string | null
          outcome_note?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scoring_mode?: string | null
          status?: string
          student_id: string
          supervisor_id?: string | null
          title: string
          topic_source?: string
          updated_at?: string
        }
        Update: {
          abstract?: string
          created_at?: string
          defence_at?: string | null
          defence_reminded_at?: string | null
          defence_venue?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          final_approved_at?: string | null
          final_score?: number | null
          id?: string
          individual_weight?: number
          is_group?: boolean
          members_locked?: boolean
          outcome?: string | null
          outcome_at?: string | null
          outcome_note?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scoring_mode?: string | null
          status?: string
          student_id?: string
          supervisor_id?: string | null
          title?: string
          topic_source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "projects_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_success_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_success_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_success_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      question_bank: {
        Row: {
          ai_generated: boolean
          archived: boolean
          code_language: string | null
          code_snippet: string | null
          cohort_id: string | null
          correct_answer: Json | null
          course_id: string
          created_at: string
          created_by: string | null
          explanation: string | null
          id: string
          image_url: string | null
          options: Json | null
          points: number
          question_text: string
          question_type: string
          rubric: string | null
          rubric_approved_at: string | null
          rubric_approved_by: string | null
          rubric_draft: string | null
          rubric_source: string | null
          source_material_id: string | null
          status: string
          tags: string[] | null
          updated_at: string
        }
        Insert: {
          ai_generated?: boolean
          archived?: boolean
          code_language?: string | null
          code_snippet?: string | null
          cohort_id?: string | null
          correct_answer?: Json | null
          course_id: string
          created_at?: string
          created_by?: string | null
          explanation?: string | null
          id?: string
          image_url?: string | null
          options?: Json | null
          points?: number
          question_text: string
          question_type: string
          rubric?: string | null
          rubric_approved_at?: string | null
          rubric_approved_by?: string | null
          rubric_draft?: string | null
          rubric_source?: string | null
          source_material_id?: string | null
          status?: string
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          ai_generated?: boolean
          archived?: boolean
          code_language?: string | null
          code_snippet?: string | null
          cohort_id?: string | null
          correct_answer?: Json | null
          course_id?: string
          created_at?: string
          created_by?: string | null
          explanation?: string | null
          id?: string
          image_url?: string | null
          options?: Json | null
          points?: number
          question_text?: string
          question_type?: string
          rubric?: string | null
          rubric_approved_at?: string | null
          rubric_approved_by?: string | null
          rubric_draft?: string | null
          rubric_source?: string | null
          source_material_id?: string | null
          status?: string
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_bank_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_bank_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_bank_rubric_approved_by_fkey"
            columns: ["rubric_approved_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "question_bank_rubric_approved_by_fkey"
            columns: ["rubric_approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_bank_source_material_id_fkey"
            columns: ["source_material_id"]
            isOneToOne: false
            referencedRelation: "course_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule: {
        Row: {
          activity_type: string | null
          cohort_id: string | null
          counts_for_attendance: boolean
          course_id: string | null
          created_at: string | null
          date: string
          day: string | null
          description: string | null
          end_time: string | null
          id: string
          start_time: string | null
        }
        Insert: {
          activity_type?: string | null
          cohort_id?: string | null
          counts_for_attendance?: boolean
          course_id?: string | null
          created_at?: string | null
          date: string
          day?: string | null
          description?: string | null
          end_time?: string | null
          id?: string
          start_time?: string | null
        }
        Update: {
          activity_type?: string | null
          cohort_id?: string | null
          counts_for_attendance?: boolean
          course_id?: string | null
          created_at?: string | null
          date?: string
          day?: string | null
          description?: string | null
          end_time?: string | null
          id?: string
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      school_events: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          end_date: string | null
          id: string
          start_date: string
          target_cohort_id: string | null
          title: string
          whatsapp_reminded_at: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          start_date: string
          target_cohort_id?: string | null
          title: string
          whatsapp_reminded_at?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          start_date?: string
          target_cohort_id?: string | null
          title?: string
          whatsapp_reminded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_events_target_cohort_id_fkey"
            columns: ["target_cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_files: {
        Row: {
          content: string
          content_type: string
          created_at: string
          default_content: string
          description: string | null
          id: string
          is_published: boolean
          label: string
          path: string
          slug: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          content?: string
          content_type?: string
          created_at?: string
          default_content?: string
          description?: string | null
          id?: string
          is_published?: boolean
          label: string
          path: string
          slug: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: string
          content_type?: string
          created_at?: string
          default_content?: string
          description?: string | null
          id?: string
          is_published?: boolean
          label?: string
          path?: string
          slug?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "seo_files_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "seo_files_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_logs: {
        Row: {
          activity_date: string
          category: string
          created_at: string
          description: string
          hours: number
          id: string
          location: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          student_id: string
          supervisor_contact: string | null
          supervisor_name: string | null
        }
        Insert: {
          activity_date: string
          category: string
          created_at?: string
          description: string
          hours: number
          id?: string
          location?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id: string
          supervisor_contact?: string | null
          supervisor_name?: string | null
        }
        Update: {
          activity_date?: string
          category?: string
          created_at?: string
          description?: string
          hours?: number
          id?: string
          location?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id?: string
          supervisor_contact?: string | null
          supervisor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      site_content: {
        Row: {
          content: string
          created_at: string | null
          id: string
          label: string
          page: string
          section_key: string
          updated_at: string | null
        }
        Insert: {
          content?: string
          created_at?: string | null
          id?: string
          label?: string
          page: string
          section_key: string
          updated_at?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          label?: string
          page?: string
          section_key?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      student_cohort_moves: {
        Row: {
          fees_raised_amount: number
          fees_raised_count: number
          fees_waived_amount: number
          fees_waived_count: number
          from_cohort_id: string | null
          from_student_code: string | null
          id: string
          moved_at: string
          moved_by: string | null
          reason: string | null
          student_id: string
          to_cohort_id: string
          to_student_code: string | null
        }
        Insert: {
          fees_raised_amount?: number
          fees_raised_count?: number
          fees_waived_amount?: number
          fees_waived_count?: number
          from_cohort_id?: string | null
          from_student_code?: string | null
          id?: string
          moved_at?: string
          moved_by?: string | null
          reason?: string | null
          student_id: string
          to_cohort_id: string
          to_student_code?: string | null
        }
        Update: {
          fees_raised_amount?: number
          fees_raised_count?: number
          fees_waived_amount?: number
          fees_waived_count?: number
          from_cohort_id?: string | null
          from_student_code?: string | null
          id?: string
          moved_at?: string
          moved_by?: string | null
          reason?: string | null
          student_id?: string
          to_cohort_id?: string
          to_student_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_cohort_moves_from_cohort_id_fkey"
            columns: ["from_cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_cohort_moves_moved_by_fkey"
            columns: ["moved_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "student_cohort_moves_moved_by_fkey"
            columns: ["moved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_cohort_moves_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_cohort_moves_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_cohort_moves_to_cohort_id_fkey"
            columns: ["to_cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          admission_status: string | null
          age: number | null
          approval_token: string | null
          approval_token_used: boolean | null
          approved_at: string | null
          bio: string | null
          cohort_id: string | null
          created_at: string | null
          date_of_birth: string | null
          educational_background: string | null
          fees_paid: number | null
          gender: string | null
          graduation_date: string | null
          has_discovered_ministry: boolean | null
          id: string
          is_approved: boolean | null
          is_born_again: boolean | null
          is_staff_preview: boolean
          learning_mode: string | null
          marital_status: string | null
          ministry_description: string | null
          name_on_certificate: string | null
          pending_name_change: string | null
          preferred_language: string | null
          profile_complete_override: boolean
          profile_id: string
          profile_image_url: string | null
          requested_learning_mode: string | null
          show_email: boolean | null
          show_phone: boolean
          student_code: string | null
          total_fees_due: number | null
        }
        Insert: {
          address?: string | null
          admission_status?: string | null
          age?: number | null
          approval_token?: string | null
          approval_token_used?: boolean | null
          approved_at?: string | null
          bio?: string | null
          cohort_id?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          educational_background?: string | null
          fees_paid?: number | null
          gender?: string | null
          graduation_date?: string | null
          has_discovered_ministry?: boolean | null
          id?: string
          is_approved?: boolean | null
          is_born_again?: boolean | null
          is_staff_preview?: boolean
          learning_mode?: string | null
          marital_status?: string | null
          ministry_description?: string | null
          name_on_certificate?: string | null
          pending_name_change?: string | null
          preferred_language?: string | null
          profile_complete_override?: boolean
          profile_id: string
          profile_image_url?: string | null
          requested_learning_mode?: string | null
          show_email?: boolean | null
          show_phone?: boolean
          student_code?: string | null
          total_fees_due?: number | null
        }
        Update: {
          address?: string | null
          admission_status?: string | null
          age?: number | null
          approval_token?: string | null
          approval_token_used?: boolean | null
          approved_at?: string | null
          bio?: string | null
          cohort_id?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          educational_background?: string | null
          fees_paid?: number | null
          gender?: string | null
          graduation_date?: string | null
          has_discovered_ministry?: boolean | null
          id?: string
          is_approved?: boolean | null
          is_born_again?: boolean | null
          is_staff_preview?: boolean
          learning_mode?: string | null
          marital_status?: string | null
          ministry_description?: string | null
          name_on_certificate?: string | null
          pending_name_change?: string | null
          preferred_language?: string | null
          profile_complete_override?: boolean
          profile_id?: string
          profile_image_url?: string | null
          requested_learning_mode?: string | null
          show_email?: boolean | null
          show_phone?: boolean
          student_code?: string | null
          total_fees_due?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "students_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          key: string
          updated_at: string | null
          value: Json | null
        }
        Insert: {
          key: string
          updated_at?: string | null
          value?: Json | null
        }
        Update: {
          key?: string
          updated_at?: string | null
          value?: Json | null
        }
        Relationships: []
      }
      whatsapp_auth_state: {
        Row: {
          id: string
          updated_at: string
          value: Json
        }
        Insert: {
          id: string
          updated_at?: string
          value: Json
        }
        Update: {
          id?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      whatsapp_conversations: {
        Row: {
          awaiting: string | null
          awaiting_until: string | null
          handover_at: string | null
          handover_closed_at: string | null
          handover_closed_by: string | null
          handover_reason: string | null
          jid: string
          last_seen_at: string
          messages_in_window: number
          unanswered_streak: number
          window_started_at: string
        }
        Insert: {
          awaiting?: string | null
          awaiting_until?: string | null
          handover_at?: string | null
          handover_closed_at?: string | null
          handover_closed_by?: string | null
          handover_reason?: string | null
          jid: string
          last_seen_at?: string
          messages_in_window?: number
          unanswered_streak?: number
          window_started_at?: string
        }
        Update: {
          awaiting?: string | null
          awaiting_until?: string | null
          handover_at?: string | null
          handover_closed_at?: string | null
          handover_closed_by?: string | null
          handover_reason?: string | null
          jid?: string
          last_seen_at?: string
          messages_in_window?: number
          unanswered_streak?: number
          window_started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_conversations_handover_closed_by_fkey"
            columns: ["handover_closed_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "whatsapp_conversations_handover_closed_by_fkey"
            columns: ["handover_closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_gateway_status: {
        Row: {
          connection: string
          id: boolean
          jid: string | null
          last_alert_at: string | null
          last_error: string | null
          last_seen_at: string
          reconnect_count: number
        }
        Insert: {
          connection?: string
          id?: boolean
          jid?: string | null
          last_alert_at?: string | null
          last_error?: string | null
          last_seen_at?: string
          reconnect_count?: number
        }
        Update: {
          connection?: string
          id?: boolean
          jid?: string | null
          last_alert_at?: string | null
          last_error?: string | null
          last_seen_at?: string
          reconnect_count?: number
        }
        Relationships: []
      }
      whatsapp_inbound_log: {
        Row: {
          ai_generated: boolean
          body: string | null
          command: string | null
          from_jid: string
          id: string
          received_at: string
          replied: boolean
          reply: string | null
          student_id: string | null
        }
        Insert: {
          ai_generated?: boolean
          body?: string | null
          command?: string | null
          from_jid: string
          id?: string
          received_at?: string
          replied?: boolean
          reply?: string | null
          student_id?: string | null
        }
        Update: {
          ai_generated?: boolean
          body?: string | null
          command?: string | null
          from_jid?: string
          id?: string
          received_at?: string
          replied?: boolean
          reply?: string | null
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_inbound_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_inbound_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_outbound_log: {
        Row: {
          body: string | null
          error: string | null
          id: string
          idempotency_key: string | null
          message_id: string | null
          outcome: string
          sent_at: string
          source: string | null
          student_id: string | null
          to_jid: string
        }
        Insert: {
          body?: string | null
          error?: string | null
          id?: string
          idempotency_key?: string | null
          message_id?: string | null
          outcome: string
          sent_at?: string
          source?: string | null
          student_id?: string | null
          to_jid: string
        }
        Update: {
          body?: string | null
          error?: string | null
          id?: string
          idempotency_key?: string | null
          message_id?: string | null
          outcome?: string
          sent_at?: string
          source?: string | null
          student_id?: string | null
          to_jid?: string
        }
        Relationships: []
      }
      whatsapp_settings: {
        Row: {
          admin_jids: string[]
          alert_admissions_digest: boolean
          alert_assignment_published: boolean
          alert_audit_retention: boolean
          alert_certificate_revoked: boolean
          alert_device_conflict: boolean
          alert_email_failures: boolean
          alert_event_reminder: boolean
          alert_exam_close_digest: boolean
          alert_exam_integrity: boolean
          alert_exam_missed: boolean
          alert_exam_published: boolean
          alert_exam_starting_soon: boolean
          alert_grading_backlog: boolean
          alert_live_started: boolean
          alert_material_uploaded: boolean
          alert_ops_check: boolean
          alert_payment_receipt: boolean
          alert_revenue_digest: boolean
          audit_retention_months: number
          enabled: boolean
          exam_reminder_minutes: number
          grading_backlog_days: number
          handover_enabled: boolean
          handover_hours: number
          handover_streak_trigger: number
          id: boolean
          inbound_enabled: boolean
          inbound_replies_per_hour: number
          message_signature: string
          mirror_announcements: boolean
          notify_admission_decision: boolean
          notify_assignment_graded: boolean
          notify_certificate_issued: boolean
          notify_number_fix: boolean
          notify_payment_rejected: boolean
          notify_payment_verified: boolean
          notify_profile_incomplete: boolean
          notify_results_released: boolean
          official_group_jid: string | null
          quota_warn_percent: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          admin_jids?: string[]
          alert_admissions_digest?: boolean
          alert_assignment_published?: boolean
          alert_audit_retention?: boolean
          alert_certificate_revoked?: boolean
          alert_device_conflict?: boolean
          alert_email_failures?: boolean
          alert_event_reminder?: boolean
          alert_exam_close_digest?: boolean
          alert_exam_integrity?: boolean
          alert_exam_missed?: boolean
          alert_exam_published?: boolean
          alert_exam_starting_soon?: boolean
          alert_grading_backlog?: boolean
          alert_live_started?: boolean
          alert_material_uploaded?: boolean
          alert_ops_check?: boolean
          alert_payment_receipt?: boolean
          alert_revenue_digest?: boolean
          audit_retention_months?: number
          enabled?: boolean
          exam_reminder_minutes?: number
          grading_backlog_days?: number
          handover_enabled?: boolean
          handover_hours?: number
          handover_streak_trigger?: number
          id?: boolean
          inbound_enabled?: boolean
          inbound_replies_per_hour?: number
          message_signature?: string
          mirror_announcements?: boolean
          notify_admission_decision?: boolean
          notify_assignment_graded?: boolean
          notify_certificate_issued?: boolean
          notify_number_fix?: boolean
          notify_payment_rejected?: boolean
          notify_payment_verified?: boolean
          notify_profile_incomplete?: boolean
          notify_results_released?: boolean
          official_group_jid?: string | null
          quota_warn_percent?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          admin_jids?: string[]
          alert_admissions_digest?: boolean
          alert_assignment_published?: boolean
          alert_audit_retention?: boolean
          alert_certificate_revoked?: boolean
          alert_device_conflict?: boolean
          alert_email_failures?: boolean
          alert_event_reminder?: boolean
          alert_exam_close_digest?: boolean
          alert_exam_integrity?: boolean
          alert_exam_missed?: boolean
          alert_exam_published?: boolean
          alert_exam_starting_soon?: boolean
          alert_grading_backlog?: boolean
          alert_live_started?: boolean
          alert_material_uploaded?: boolean
          alert_ops_check?: boolean
          alert_payment_receipt?: boolean
          alert_revenue_digest?: boolean
          audit_retention_months?: number
          enabled?: boolean
          exam_reminder_minutes?: number
          grading_backlog_days?: number
          handover_enabled?: boolean
          handover_hours?: number
          handover_streak_trigger?: number
          id?: boolean
          inbound_enabled?: boolean
          inbound_replies_per_hour?: number
          message_signature?: string
          mirror_announcements?: boolean
          notify_admission_decision?: boolean
          notify_assignment_graded?: boolean
          notify_certificate_issued?: boolean
          notify_number_fix?: boolean
          notify_payment_rejected?: boolean
          notify_payment_verified?: boolean
          notify_profile_incomplete?: boolean
          notify_results_released?: boolean
          official_group_jid?: string | null
          quota_warn_percent?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "whatsapp_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      course_offerings: {
        Row: {
          cohort_id: string | null
          code: string | null
          description: string | null
          feedback_open: boolean | null
          home_cohort_id: string | null
          id: string | null
          is_completed: boolean | null
          is_shared: boolean | null
          lecturer: string | null
          semester: number | null
          start_date: string | null
          title: string | null
        }
        Relationships: []
      }
      alumni_testimony_wall: {
        Row: {
          avatar_url: string | null
          body: string | null
          cohort_name: string | null
          created_at: string | null
          first_name: string | null
          id: string | null
          last_name: string | null
          serving_as: string | null
          serving_at: string | null
          student_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alumni_testimonies_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumni_testimonies_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      classmate_directory: {
        Row: {
          avatar_url: string | null
          cohort_id: string | null
          cohort_name: string | null
          display_name: string | null
          email: string | null
          first_name: string | null
          last_name: string | null
          phone: string | null
          profile_id: string | null
          role: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      course_answer_feed: {
        Row: {
          author_avatar_url: string | null
          author_first_name: string | null
          author_id: string | null
          author_is_staff: boolean | null
          author_last_name: string | null
          body: string | null
          created_at: string | null
          id: string | null
          question_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_answers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "course_answers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "course_question_feed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "course_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_feedback_responses: {
        Row: {
          course_id: string | null
          id: string | null
          improve: string | null
          liked: string | null
          rating_content: number | null
          rating_materials: number | null
          rating_overall: number | null
          rating_teaching: number | null
          sent_on: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_feedback_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_question_feed: {
        Row: {
          answer_count: number | null
          author_avatar_url: string | null
          author_first_name: string | null
          author_id: string | null
          author_is_staff: boolean | null
          author_last_name: string | null
          body: string | null
          cohort_id: string | null
          course_code: string | null
          course_id: string | null
          course_title: string | null
          created_at: string | null
          has_staff_answer: boolean | null
          id: string | null
          is_resolved: boolean | null
          last_activity_at: string | null
          title: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_questions_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "course_questions_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_questions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_question_paper: {
        Row: {
          code_language: string | null
          code_snippet: string | null
          display_order: number | null
          exam_id: string | null
          id: string | null
          image_url: string | null
          options: Json | null
          points: number | null
          question_text: string | null
          question_type: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      my_exam_attempts: {
        Row: {
          auto_submitted: boolean | null
          created_at: string | null
          exam_id: string | null
          graded_at: string | null
          id: string | null
          manual_score_override: number | null
          max_points: number | null
          score: number | null
          server_deadline_at: string | null
          started_at: string | null
          status: string | null
          student_id: string | null
          submission_reason: string | null
          submitted_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_result_answers: {
        Row: {
          answer: Json | null
          attempt_id: string | null
          correct_answer: Json | null
          exam_id: string | null
          explanation: string | null
          id: string | null
          is_correct: boolean | null
          manual_feedback: string | null
          options: Json | null
          points: number | null
          points_awarded: number | null
          question_id: string | null
          question_text: string | null
          question_type: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_answers_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "exam_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "exam_question_paper"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "question_bank"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      graduate_directory: {
        Row: {
          avatar_url: string | null
          cohort_id: string | null
          cohort_name: string | null
          first_name: string | null
          id: string | null
          last_name: string | null
          location: string | null
          serving_as: string | null
          serving_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      project_archive: {
        Row: {
          abstract: string | null
          authors: string | null
          cohort_name: string | null
          completed_at: string | null
          file_name: string | null
          file_path: string | null
          id: string | null
          is_group: boolean | null
          source: string | null
          title: string | null
          year: number | null
        }
        Relationships: []
      }
      project_overview: {
        Row: {
          abstract: string | null
          cohort_id: string | null
          cohort_name: string | null
          created_at: string | null
          defence_at: string | null
          defence_venue: string | null
          final_approved_at: string | null
          final_score: number | null
          id: string | null
          individual_weight: number | null
          is_group: boolean | null
          member_names: string | null
          members: Json | null
          members_locked: boolean | null
          outcome: string | null
          outcome_at: string | null
          outcome_note: string | null
          review_note: string | null
          reviewed_at: string | null
          scoring_mode: string | null
          status: string | null
          student_code: string | null
          student_first_name: string | null
          student_id: string | null
          student_last_name: string | null
          supervisor_id: string | null
          supervisor_name: string | null
          title: string | null
          topic_source: string | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "graduate_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "classmate_directory"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "projects_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      project_trash: {
        Row: {
          cohort_id: string | null
          cohort_name: string | null
          deleted_at: string | null
          id: string | null
          people: string | null
          purge_at: string | null
          title: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      live_replay_delete: {
        Args: { p_broadcast_id: string; p_started_at?: string; p_title?: string }
        Returns: undefined
      }
      live_replay_rename: {
        Args: { p_broadcast_id: string; p_name: string; p_started_at?: string }
        Returns: undefined
      }
      activity_daily: {
        Args: { p_cohort_id?: string; p_days?: number }
        Returns: {
          active_users: number
          ai_calls: number
          day: string
          downloads: number
          views: number
        }[]
      }
      activity_pulse: {
        Args: never
        Returns: {
          active_today: number
          active_week: number
          downloads_today: number
          downloads_week: number
          first_event_day: string
          views_today: number
          views_week: number
        }[]
      }
      activity_top_subjects: {
        Args: {
          p_cohort_id?: string
          p_days?: number
          p_kind: string
          p_limit?: number
        }
        Returns: {
          events: number
          people: number
          subject: string
          subject_id: string
        }[]
      }
      adjust_fee_amount_paid: {
        Args: { p_delta: number; p_fee_id: string }
        Returns: undefined
      }
      admin_approve_payment: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      admin_delete_manual_payment: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      admin_record_manual_payment: {
        Args: {
          p_amount?: number
          p_covered_by_payment_id?: string
          p_note?: string
          p_payment_date?: string
          p_payment_method?: string
          p_student_fee_id: string
        }
        Returns: string
      }
      admin_set_fee_due: {
        Args: { p_amount_due: number; p_fee_id: string }
        Returns: undefined
      }
      admin_set_fee_waived: {
        Args: { p_fee_id: string; p_reason?: string; p_waived: boolean }
        Returns: undefined
      }
      admin_set_payment_fee: {
        Args: { p_payment_id: string; p_student_fee_id: string }
        Returns: undefined
      }
      admin_set_payment_fee_by_structure: {
        Args: { p_fee_structure_id: string; p_payment_id: string }
        Returns: string
      }
      admin_update_fee_structure: {
        Args: { p_amount: number; p_id: string; p_learning_modes: string[] }
        Returns: Json
      }
      ai_consume_quota: {
        Args: { p_feature: string; p_limit: number; p_user_id: string }
        Returns: {
          allowed: boolean
          quota: number
          used: number
        }[]
      }
      ai_record_model_call: {
        Args: { p_ok: boolean; p_provider_id: string }
        Returns: number
      }
      ai_usage_daily: {
        Args: { p_days?: number }
        Returns: {
          calls: number
          day: string
          feature: string
          people: number
        }[]
      }
      approve_student_by_token: { Args: { token: string }; Returns: Json }
      approve_student_payment: {
        Args: {
          p_amount: number
          p_fee_type: string
          p_payment_id: string
          p_student_id: string
        }
        Returns: undefined
      }
      audit_log_event: {
        Args: {
          p_action: string
          p_entity_id: string
          p_entity_type: string
          p_metadata?: Json
          p_new?: Json
          p_old?: Json
          p_summary: string
        }
        Returns: undefined
      }
      can_access_course_discussion: {
        Args: { p_course_id: string }
        Returns: boolean
      }
      can_hand_in_project_work: {
        Args: { p_kind: string; p_project_id: string; p_stage_id: string }
        Returns: boolean
      }
      delete_project: { Args: { p_project_id: string }; Returns: undefined }
      ensure_staff_preview_student: {
        Args: { p_profile_id: string }
        Returns: undefined
      }
      exam_targets_student: {
        Args: { p_exam_id: string; p_student_id: string }
        Returns: boolean
      }
      exam_window_for: {
        Args: { p_exam_id: string; p_student_id?: string }
        Returns: {
          end_at: string
          overridden: boolean
          start_at: string
        }[]
      }
      fee_structure_applies: {
        Args: { p_modes: string[]; p_student_mode: string }
        Returns: boolean
      }
      get_my_role: { Args: never; Returns: string }
      get_my_student_id: { Args: never; Returns: string }
      is_my_graduate_record: {
        Args: { p_student_id: string }
        Returns: boolean
      }
      is_my_project: { Args: { p_project_id: string }; Returns: boolean }
      is_profile_complete: { Args: { _user_id: string }; Returns: boolean }
      issue_certificate: {
        Args: { p_student_id: string }
        Returns: {
          cohort_id: string | null
          id: string
          issued_at: string
          issued_by: string | null
          revoke_reason: string | null
          revoked_at: string | null
          serial: string
          student_code_at_issue: string | null
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "certificates"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      log_exam_access: {
        Args: {
          p_detail?: string
          p_event: string
          p_exam_id?: string
          p_user_agent?: string
        }
        Returns: undefined
      }
      log_manual_admission_email: {
        Args: {
          p_email_type: string
          p_recipient_email: string
          p_student_id: string
        }
        Returns: undefined
      }
      move_student_to_cohort: {
        Args: { p_reason?: string; p_student_id: string; p_to_cohort: string }
        Returns: Json
      }
      move_students_to_cohort: {
        Args: {
          p_reason?: string
          p_student_ids: string[]
          p_to_cohort: string
        }
        Returns: {
          detail: Json
          error: string
          moved: boolean
          student_id: string
        }[]
      }
      next_certificate_serial: { Args: never; Returns: string }
      next_student_code: {
        Args: { p_cohort_id: string; p_exclude_student?: string }
        Returns: string
      }
      normalize_msisdn: { Args: { raw: string }; Returns: string }
      ops_usage_snapshot: { Args: never; Returns: Json }
      project_defence_reminders: { Args: never; Returns: undefined }
      project_notify_members: {
        Args: { p_body: string; p_project_id: string; p_title: string }
        Returns: undefined
      }
      project_people: { Args: { p_project_id: string }; Returns: string }
      project_purge_deleted: { Args: never; Returns: undefined }
      project_refresh_scores: {
        Args: { p_project_id: string }
        Returns: undefined
      }
      public_fee_summary: {
        Args: never
        Returns: {
          amount: number
          cohort_name: string
          fee_name: string
          learning_modes: string[]
        }[]
      }
      reconcile_student_fees: {
        Args: { p_student_id: string }
        Returns: undefined
      }
      reset_exam_attempt: {
        Args: { p_attempt_id: string; p_reason?: string }
        Returns: Json
      }
      restore_project: { Args: { p_project_id: string }; Returns: undefined }
      save_project_score: {
        Args: {
          p_comment?: string
          p_member_id: string
          p_project_id: string
          p_scores: Json
          p_student_id: string
        }
        Returns: undefined
      }
      save_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_user_agent?: string
        }
        Returns: undefined
      }
      set_certificate_revocation: {
        Args: { p_reason?: string; p_revoked: boolean; p_serial: string }
        Returns: {
          cohort_id: string | null
          id: string
          issued_at: string
          issued_by: string | null
          revoke_reason: string | null
          revoked_at: string | null
          serial: string
          student_code_at_issue: string | null
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "certificates"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_project_topic: {
        Args: {
          p_abstract: string
          p_partner_profile_ids?: string[]
          p_title: string
        }
        Returns: string
      }
      verify_certificate: { Args: { p_serial: string }; Returns: Json }
      whatsapp_msisdn_candidates: { Args: { raw: string }; Returns: string[] }
      whatsapp_remember_lid: {
        Args: { p_lid: string; p_phone_jid: string }
        Returns: undefined
      }
      whatsapp_student_for_jid: { Args: { p_jid: string }; Returns: string }
      whatsapp_sweep_event_reminders: { Args: never; Returns: undefined }
      whatsapp_sweep_exam_reminders: { Args: never; Returns: undefined }
      whatsapp_sweep_missed_exams: { Args: never; Returns: undefined }
      whatsapp_sweep_new_assignments: { Args: never; Returns: undefined }
      whatsapp_sweep_new_materials: { Args: never; Returns: undefined }
      whatsapp_target_for_student: {
        Args: { p_student_id: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

