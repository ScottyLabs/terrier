mod common;

use anyhow::Context;
use axum::{
    body::Body,
    http::{Request, StatusCode, header::CONTENT_TYPE},
};
use common::{TestApp, TestSession};
use sea_orm::{ConnectionTrait, DatabaseConnection, DbBackend, Statement};
use terrier_server::audit::Scope;
use uuid::Uuid;

async fn mutate(db: &DatabaseConnection, scope: Scope, sql: String) -> anyhow::Result<()> {
    terrier_server::audit::automatic(db, scope, "Integration test fixture", |tx| {
        Box::pin(async move {
            tx.execute_unprepared(&sql)
                .await
                .map_err(|error| terrier_server::error::ApiError::Internal(error.into()))?;
            Ok(())
        })
    })
    .await
    .map_err(|error| anyhow::anyhow!("{error:?}"))
}

/// A hackathon with one team. `members` join in the listed order, one hour apart;
/// rows are inserted newest first so the result can't depend on insertion order.
async fn team(app: &TestApp, members: &[&TestSession]) -> anyhow::Result<(Uuid, Uuid)> {
    let hackathon = Uuid::new_v4();
    let team = Uuid::new_v4();
    mutate(
        &app.db,
        Scope::Global,
        format!(
            "INSERT INTO hackathon(id,slug,name,description,is_active,max_team_size,max_participants,location,contact_email,application_schema,data,application_deadline,team_formation_deadline,submission_deadline) VALUES('{hackathon}','{hackathon}','Fixture','Fixture',true,4,100,'Campus','fixture@example.com','{{}}','{{}}',clock_timestamp()+interval '1 day',clock_timestamp()+interval '2 days',clock_timestamp()+interval '3 days');"
        ),
    )
    .await?;
    let mut sql = String::new();
    for member in members {
        sql.push_str(&format!(
            "INSERT INTO user_hackathon_role(user_id,hackathon_id,role) VALUES('{}','{hackathon}','hacker');",
            member.user_id
        ));
    }
    sql.push_str(&format!(
        "INSERT INTO team(id,hackathon_id,name) VALUES('{team}','{hackathon}','Team');"
    ));
    for (index, member) in members.iter().enumerate().rev() {
        let hours_ago = members.len() - index;
        sql.push_str(&format!(
            "INSERT INTO team_member(team_id,user_id,hackathon_id,status,is_leader,requested_at,joined_at) VALUES('{team}','{}','{hackathon}','active',{},now()-interval '{hours_ago} hours',now()-interval '{hours_ago} hours');",
            member.user_id,
            index == 0
        ));
    }
    mutate(&app.db, Scope::HackathonExclusive(hackathon), sql).await?;
    Ok((hackathon, team))
}

async fn leave(
    app: &TestApp,
    caller: &TestSession,
    hackathon: Uuid,
    team: Uuid,
    target: Uuid,
) -> anyhow::Result<StatusCode> {
    let request = caller
        .authorize(Request::patch(format!(
            "/api/hackathons/{hackathon}/teams/{team}/members/{target}"
        )))
        .header(CONTENT_TYPE, "application/json")
        .body(Body::from(r#"{"is_active":false}"#))?;
    Ok(app.send(request).await?.status())
}

async fn leaders(app: &TestApp, team: Uuid) -> anyhow::Result<Vec<Uuid>> {
    let rows = app
        .db
        .query_all_raw(Statement::from_string(
            DbBackend::Postgres,
            format!(
                "SELECT user_id FROM team_member WHERE team_id='{team}' AND status='active' AND is_leader"
            ),
        ))
        .await?;
    rows.iter()
        .map(|row| Ok(row.try_get::<Uuid>("", "user_id")?))
        .collect()
}

async fn status(app: &TestApp, team: Uuid, user: Uuid) -> anyhow::Result<(String, bool)> {
    let row = app
        .db
        .query_one_raw(Statement::from_string(
            DbBackend::Postgres,
            format!(
                "SELECT status::text AS status, ended_at IS NOT NULL AS ended FROM team_member WHERE team_id='{team}' AND user_id='{user}'"
            ),
        ))
        .await?
        .context("missing membership")?;
    Ok((row.try_get("", "status")?, row.try_get("", "ended")?))
}

async fn team_is_active(app: &TestApp, team: Uuid) -> anyhow::Result<bool> {
    let row = app
        .db
        .query_one_raw(Statement::from_string(
            DbBackend::Postgres,
            format!("SELECT is_active FROM team WHERE id='{team}'"),
        ))
        .await?
        .context("missing team")?;
    Ok(row.try_get("", "is_active")?)
}

#[tokio::test]
async fn leadership_passes_to_the_member_who_joined_first() -> anyhow::Result<()> {
    let app = TestApp::new().await?;
    let leader = app.login("leader").await?;
    let first = app.login("first").await?;
    let second = app.login("second").await?;
    let (hackathon, team) = team(&app, &[&leader, &first, &second]).await?;
    assert_eq!(leaders(&app, team).await?, [leader.user_id]);

    // The leader leaves: the member who joined first takes over, not the newest.
    assert_eq!(
        leave(&app, &leader, hackathon, team, leader.user_id).await?,
        StatusCode::NO_CONTENT
    );
    assert_eq!(leaders(&app, team).await?, [first.user_id]);
    assert_eq!(
        status(&app, team, leader.user_id).await?,
        ("removed".into(), true)
    );

    // The new leader leaves too: the last remaining member takes over.
    assert_eq!(
        leave(&app, &first, hackathon, team, first.user_id).await?,
        StatusCode::NO_CONTENT
    );
    assert_eq!(leaders(&app, team).await?, [second.user_id]);
    assert!(team_is_active(&app, team).await?);

    // The last member leaves: nobody is left to lead, so the team is deactivated.
    assert_eq!(
        leave(&app, &second, hackathon, team, second.user_id).await?,
        StatusCode::NO_CONTENT
    );
    assert!(leaders(&app, team).await?.is_empty());
    assert!(!team_is_active(&app, team).await?);

    app.close().await
}

#[tokio::test]
async fn a_member_leaving_keeps_the_leader() -> anyhow::Result<()> {
    let app = TestApp::new().await?;
    let leader = app.login("leader").await?;
    let member = app.login("member").await?;
    let (hackathon, team) = team(&app, &[&leader, &member]).await?;

    assert_eq!(
        leave(&app, &member, hackathon, team, member.user_id).await?,
        StatusCode::NO_CONTENT
    );
    assert_eq!(leaders(&app, team).await?, [leader.user_id]);
    assert!(team_is_active(&app, team).await?);

    app.close().await
}

#[tokio::test]
async fn only_the_leader_can_remove_someone_else() -> anyhow::Result<()> {
    let app = TestApp::new().await?;
    let leader = app.login("leader").await?;
    let first = app.login("first").await?;
    let second = app.login("second").await?;
    let (hackathon, team) = team(&app, &[&leader, &first, &second]).await?;

    // A member can't remove another member or the leader.
    assert_eq!(
        leave(&app, &first, hackathon, team, second.user_id).await?,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        leave(&app, &first, hackathon, team, leader.user_id).await?,
        StatusCode::FORBIDDEN
    );
    // The leader can remove a member, and stays leader.
    assert_eq!(
        leave(&app, &leader, hackathon, team, second.user_id).await?,
        StatusCode::NO_CONTENT
    );
    assert_eq!(leaders(&app, team).await?, [leader.user_id]);

    app.close().await
}

#[tokio::test]
async fn setting_is_active_true_is_rejected() -> anyhow::Result<()> {
    let app = TestApp::new().await?;
    let leader = app.login("leader").await?;
    let (hackathon, team) = team(&app, &[&leader]).await?;
    let request = leader
        .authorize(Request::patch(format!(
            "/api/hackathons/{hackathon}/teams/{team}/members/{}",
            leader.user_id
        )))
        .header(CONTENT_TYPE, "application/json")
        .body(Body::from(r#"{"is_active":true}"#))?;
    assert_eq!(app.send(request).await?.status(), StatusCode::BAD_REQUEST);
    assert_eq!(leaders(&app, team).await?, [leader.user_id]);

    app.close().await
}
