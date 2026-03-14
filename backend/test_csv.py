import io
import csv

decoded_file = 'email,first_name,last_name,title,company_name\njohn@example.com,John,Doe,CEO,Acme Corp\njane.smith@techcorp.io,Jane,Smith,CTO,TechCorp\n,,NoEmail,Manager,Local Shop\nsales@win.net,Sarah,Connor,,Cyberdyne'

io_string = io.StringIO(decoded_file)
reader = csv.DictReader(io_string)

headers = {k: k.strip() for k in reader.fieldnames if k} if reader.fieldnames else {}

failed = 0
created_ids = []

for i, row in enumerate(reader):
    try:
        def get_val(r, key):
            actual_key = next((k for k, v in headers.items() if v == key), key)
            val = r.get(actual_key)
            return str(val).strip() if val is not None else ''

        email = get_val(row, 'email')
        first_name = get_val(row, 'first_name')
        last_name = get_val(row, 'last_name')
        
        if not email and not (first_name and last_name):
            raise ValueError("Missing required fields")
        
        created_ids.append(i)
    except Exception as e:
        print(f"Row {i} failed: {e}")
        failed += 1

print(f"Created: {len(created_ids)}, Failed: {failed}")
