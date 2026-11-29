use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .get_connection()
            .execute_unprepared(
                "ALTER TABLE hackathon
                    ADD COLUMN confirmation_deadline timestamptz,
                    ADD COLUMN confirmation_window_days integer,
                    ADD CONSTRAINT hackathon_confirmation_deadline_one_kind
                        CHECK (confirmation_deadline IS NULL OR confirmation_window_days IS NULL),
                    ADD CONSTRAINT hackathon_confirmation_window_days_positive
                        CHECK (confirmation_window_days > 0)",
            )
            .await
            .map(drop)
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .get_connection()
            .execute_unprepared(
                "ALTER TABLE hackathon
                    DROP COLUMN confirmation_window_days,
                    DROP COLUMN confirmation_deadline",
            )
            .await
            .map(drop)
    }
}
