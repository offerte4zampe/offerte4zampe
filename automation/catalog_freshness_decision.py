"""Pure recovery decision: blocked HTTP is not freshness evidence; main can be."""
import datetime as dt
import json
import sys


def age_hours(stamp, now):
    try:
        value = dt.datetime.fromisoformat(stamp.replace('Z', '+00:00'))
        if value.tzinfo is None:
            return None
        seconds = (now-value).total_seconds()
        return seconds/3600 if seconds >= -300 else None
    except (AttributeError, TypeError, ValueError):
        return None


def decide(public_stamp, repo_stamp, now, active_refresh=False):
    public_age, repo_age = age_hours(public_stamp, now), age_hours(repo_stamp, now)
    result = {'public_age_hours': public_age, 'repo_age_hours': repo_age}
    if public_age is not None and public_age < 7:
        return result | {'action': 'none', 'evidence': 'public_fresh'}
    if active_refresh:
        return result | {'action': 'wait', 'evidence': 'refresh_already_active'}
    if repo_age is not None and repo_age >= 7:
        return result | {'action': 'refresh_once', 'evidence': 'current_main_snapshot_stale'}
    if repo_age is not None and repo_age < 7:
        return result | {'action': 'check_deployment', 'evidence': 'main_fresh_public_stale_or_unreadable'}
    return result | {'action': 'blocked', 'evidence': 'no_verified_stale_upstream_snapshot'}


def main():
    data = json.load(sys.stdin)
    now = dt.datetime.fromisoformat(data['now'].replace('Z', '+00:00'))
    if now.tzinfo is None:
        raise ValueError('now must include a timezone')
    print(json.dumps(decide(data.get('public_generated_at'), data.get('repo_generated_at'),
                           now, data.get('active_refresh') is True)))


if __name__ == '__main__': main()
