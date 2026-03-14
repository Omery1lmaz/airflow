import io
import csv

s = "email,first_name\rjohn@example.com,John\rjane@example.com,Jane"
print("Lines with StringIO alone:", list(io.StringIO(s)))
print("DictReader with StringIO:", list(csv.DictReader(io.StringIO(s))))

# Now with newline parameter
print("DictReader with StringIO(newline=''):", list(csv.DictReader(io.StringIO(s, newline=''))))

s2 = "email,first_name\r\njohn@example.com,John"
print("DictReader with CRLF:", list(csv.DictReader(io.StringIO(s2))))
