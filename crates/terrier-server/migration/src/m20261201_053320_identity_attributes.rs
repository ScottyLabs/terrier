use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(User::Table)
                    .add_column(ColumnDef::new(User::GivenName).text())
                    .add_column(ColumnDef::new(User::FamilyName).text())
                    .add_column(ColumnDef::new(User::School).text())
                    .add_column(ColumnDef::new(User::EdupersonPrincipalName).text())
                    .add_column(
                        ColumnDef::new(User::EdupersonScopedAffiliation)
                            .array(ColumnType::Text)
                            .not_null()
                            .default("{}"),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(User::Table)
                    .drop_column(User::GivenName)
                    .drop_column(User::FamilyName)
                    .drop_column(User::School)
                    .drop_column(User::EdupersonPrincipalName)
                    .drop_column(User::EdupersonScopedAffiliation)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum User {
    Table,
    GivenName,
    FamilyName,
    School,
    EdupersonPrincipalName,
    EdupersonScopedAffiliation,
}
