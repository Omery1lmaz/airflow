import io
import csv

def test_string(s, name):
    try:
        f = io.StringIO(s, newline='')
        reader = csv.DictReader(f)
        headers = reader.fieldnames
        rows = list(reader)
        print(f"{name}: headers={headers}, rows={len(rows)}")
    except Exception as e:
        print(f"{name}: CRASH - {e}")

test_string("email,first_name\r\njohn@example.com,John", "CRLF")
test_string("email,first_name\nja@ex.com,Jane", "LF")
test_string("email,first_name\rjane@ex.com,Jane\rmary@ex.com,Mary", "CR")
test_string("", "Empty")
test_string("email,first_name", "Header Only")
test_string("email;first_name\njohn@example.com;John", "Semicolon")
