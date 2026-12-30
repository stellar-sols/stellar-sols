This draft shows how each kind of formatting looks. Keep it as a reference while you write. It is only listed when you preview the site on your own computer.

## Text and links

Write **bold** for emphasis, *italic* for titles, and `inline code` for names such as `user_id`. Links look like [the GitHub Docs](https://docs.github.com).

> Use a quote for the one sentence you want people to remember.

## Code

Name the language after the opening backticks to get highlighting. Every block has a copy button.

```python
def retry(task, attempts=5):
    """Run a task again after a failure, waiting longer each time."""
    for n in range(attempts):
        try:
            return task()
        except ConnectionError:
            if n == attempts - 1:
                raise  # out of attempts
            time.sleep(2 ** n)
```

SQL, Go, Java, JavaScript, JSON and shell work the same way:

```sql
SELECT status, COUNT(*) AS total
FROM deliveries
WHERE created_at > NOW() - INTERVAL '1 day'
GROUP BY status;
```

## Tables

| Status | Meaning | Try again? |
| --- | --- | --- |
| 429 | Too many requests | Yes, after a wait |
| 500 | Server error | Yes |
| 400 | Bad request | No |

## Lists

1. Say what you built.
2. Show what went wrong.
3. Explain what you changed.

### Smaller headings

Use a third-level heading inside a long section. The contents list shows the main headings only.

## Images

Save images in `blog/images/` and write `![What the image shows](images/diagram.png)`. The text in brackets is read aloud to people who cannot see the image.
