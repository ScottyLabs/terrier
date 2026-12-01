use anyhow::ensure;
use sea_orm::{
    ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, Set, sea_query::OnConflict,
};
use uuid::Uuid;

use crate::entities::user;

/// Profile attributes from validated Keycloak claims.
#[derive(Default)]
pub struct OidcIdentity<'a> {
    pub issuer: &'a str,
    pub subject: &'a str,
    pub email: &'a str,
    pub display_name: &'a str,
    pub given_name: Option<&'a str>,
    pub family_name: Option<&'a str>,
    pub school: Option<&'a str>,
    pub eduperson_principal_name: Option<&'a str>,
    pub eduperson_scoped_affiliation: &'a [String],
}

/// Creates a user or updates their sign-in attributes without replacing their UUID or display name.
pub async fn sync_user(
    db: &DatabaseConnection,
    identity: &OidcIdentity<'_>,
) -> anyhow::Result<user::Model> {
    for (name, value) in [
        ("issuer", identity.issuer),
        ("subject", identity.subject),
        ("email", identity.email),
        ("display name", identity.display_name),
    ] {
        ensure!(!value.trim().is_empty(), "OIDC {name} is missing");
    }

    let given_name = present(identity.given_name);
    let family_name = present(identity.family_name);
    let school = present(identity.school);
    let eduperson_principal_name = present(identity.eduperson_principal_name);
    let affiliations = identity.eduperson_scoped_affiliation.to_vec();

    if let Some(existing) = user::Entity::find()
        .filter(user::Column::OidcIssuer.eq(identity.issuer))
        .filter(user::Column::OidcSubject.eq(identity.subject))
        .one(db)
        .await
        .map_err(|error| anyhow::anyhow!(error).context("read synchronized OIDC identity"))?
        && existing.email == identity.email
        && existing.given_name == given_name
        && existing.family_name == family_name
        && existing.school == school
        && existing.eduperson_principal_name == eduperson_principal_name
        && existing.eduperson_scoped_affiliation == affiliations
    {
        return Ok(existing);
    }

    let model = user::ActiveModel {
        id: Set(Uuid::new_v4()),
        oidc_issuer: Set(identity.issuer.to_owned()),
        oidc_subject: Set(identity.subject.to_owned()),
        email: Set(identity.email.to_owned()),
        display_name: Set(identity.display_name.to_owned()),
        given_name: Set(given_name),
        family_name: Set(family_name),
        school: Set(school),
        eduperson_principal_name: Set(eduperson_principal_name),
        eduperson_scoped_affiliation: Set(affiliations),
        ..Default::default()
    };
    crate::audited_automatic!(
        db,
        crate::audit::Scope::Global,
        "Synchronize validated OIDC identity",
        |db| {
            let saved = user::Entity::insert(model)
                .on_conflict(
                    OnConflict::columns([user::Column::OidcIssuer, user::Column::OidcSubject])
                        .update_columns([
                            user::Column::Email,
                            user::Column::GivenName,
                            user::Column::FamilyName,
                            user::Column::School,
                            user::Column::EdupersonPrincipalName,
                            user::Column::EdupersonScopedAffiliation,
                        ])
                        .to_owned(),
                )
                .exec_with_returning(db)
                .await?;
            Ok(saved)
        }
    )
    .await
    .map_err(|error| match error {
        crate::error::ApiError::Internal(error) => error.context("failed to synchronize OIDC user"),
        error => anyhow::anyhow!("failed to synchronize OIDC user: {error:?}"),
    })
}

fn present(value: Option<&str>) -> Option<String> {
    value
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
}
