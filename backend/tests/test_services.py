from app.services import classify_expense, task_priority_score, extract_dates

def test_classifier():
    assert classify_expense('Uber ride') == 'Transport'
    assert classify_expense('Netflix subscription') == 'Entertainment'

def test_priority_range():
    assert 0 <= task_priority_score('high',5,60,'tomorrow') <= 99

def test_dates():
    assert '23 Aug 2026' in extract_dates('Submission deadline: 23 Aug 2026')
