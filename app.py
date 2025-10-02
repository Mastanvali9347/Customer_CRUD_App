from flask import Flask, render_template, request, jsonify
import mysql.connector
from mysql.connector import Error

app = Flask(__name__)

# MySQL Database Configuration
# Update these credentials with your actual MySQL details
DB_CONFIG = {
    'host': 'localhost',
    'user': 'root',  # Replace with your MySQL username
    'password': 'Mastan@12345',  # Replace with your MySQL password (or '' if none)
    'database': 'customer_db' # Replace with your database name
}

# Function to get MySQL connection
def get_db_connection():
    try:
        connection = mysql.connector.connect(**DB_CONFIG)
        if connection.is_connected():
            print("MySQL connection successful!")  # Debug log
            return connection
    except Error as e:
        print(f"Error connecting to MySQL: {e}")  # Debug log
        return None

# Route for home page (renders index.html)
@app.route('/')
def home():
    return render_template('index.html')

# Route to add a new customer (POST)
@app.route('/add_customer', methods=['POST'])
def add_customer():
    print("Received POST to /add_customer")  # Debug log
    
    # Get JSON data
    data = request.get_json()
    if not data:
        print("No JSON data received")  # Debug log
        return jsonify({'error': 'No data provided'}), 400
    
    print(f"Received data: {data}")  # Debug log (full payload)
    
    # Map JS field names to DB column names
    first_name = data.get('firstName', '').strip()
    last_name = data.get('lastName', '').strip()
    email = data.get('email', '').strip().lower()  # Normalize email
    phone = data.get('phone', '').strip()
    address = data.get('address', '').strip()
    city = data.get('city', '').strip()
    state = data.get('state', '').strip()
    pincode = data.get('pincode', '').strip()
    country = data.get('country', '').strip()
    
    # Basic validation (server-side)
    if not first_name or not last_name or not email or not phone:
        print("Validation failed: Missing required fields")  # Debug log
        return jsonify({'error': 'Missing required fields: firstName, lastName, email, phone'}), 400
    
    connection = get_db_connection()
    if connection is None:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = connection.cursor()
        insert_query = """
        INSERT INTO customers (first_name, last_name, email, phone, address, city, state, pincode, country)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        cursor.execute(insert_query, (first_name, last_name, email, phone, address, city, state, pincode, country))
        connection.commit()
        new_id = cursor.lastrowid
        cursor.close()
        print(f"Customer added successfully with ID: {new_id}")  # Debug log
        return jsonify({'message': 'Customer added successfully', 'id': new_id}), 201
    except Error as e:
        error_msg = str(e)
        print(f"Error adding customer: {error_msg}")  # Debug log
        if "Duplicate entry" in error_msg and "email" in error_msg:
            return jsonify({'error': 'Email already exists'}), 409  # Conflict for duplicates
        return jsonify({'error': f'Failed to add customer: {error_msg}'}), 500
    finally:
        if connection.is_connected():
            connection.close()

# Route to get all customers (GET) - for listing
@app.route('/customers', methods=['GET'])
def get_customers():
    print("Received GET to /customers")  # Debug log
    connection = get_db_connection()
    if connection is None:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = connection.cursor(dictionary=True)
        select_query = "SELECT * FROM customers ORDER BY created_at DESC"
        cursor.execute(select_query)
        customers = cursor.fetchall()
        cursor.close()
        print(f"Fetched {len(customers)} customers")  # Debug log
        return jsonify(customers)
    except Error as e:
        print(f"Error fetching customers: {e}")  # Debug log
        return jsonify({'error': f'Failed to fetch customers: {str(e)}'}), 500
    finally:
        if connection.is_connected():
            connection.close()

# Route to get a single customer (GET) - for editing
@app.route('/customer/<int:customer_id>', methods=['GET'])
def get_customer(customer_id):
    print(f"Received GET to /customer/{customer_id}")  # Debug log
    connection = get_db_connection()
    if connection is None:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = connection.cursor(dictionary=True)
        select_query = "SELECT * FROM customers WHERE id = %s"
        cursor.execute(select_query, (customer_id,))
        customer = cursor.fetchone()
        cursor.close()
        
        if customer:
            # Map DB names to JS expected names for form population
            customer['firstName'] = customer['first_name']
            customer['lastName'] = customer['last_name']
            del customer['first_name']
            del customer['last_name']
            print(f"Fetched customer {customer_id}: {customer['email']}")  # Debug log
            return jsonify(customer)
        else:
            print(f"Customer {customer_id} not found")  # Debug log
            return jsonify({'error': 'Customer not found'}), 404
    except Error as e:
        print(f"Error fetching customer: {e}")  # Debug log
        return jsonify({'error': f'Failed to fetch customer: {str(e)}'}), 500
    finally:
        if connection.is_connected():
            connection.close()

# Route to update a customer (PUT)
@app.route('/update_customer/<int:customer_id>', methods=['PUT'])
def update_customer(customer_id):
    print(f"Received PUT to /update_customer/{customer_id}")  # Debug log
    
    data = request.get_json()
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    
    print(f"Received update data: {data}")  # Debug log
    
    # Map JS field names to DB column names
    first_name = data.get('firstName', '').strip()
    last_name = data.get('lastName', '').strip()
    email = data.get('email', '').strip().lower()
    phone = data.get('phone', '').strip()
    address = data.get('address', '').strip()
    city = data.get('city', '').strip()
    state = data.get('state', '').strip()
    pincode = data.get('pincode', '').strip()
    country = data.get('country', '').strip()
    
    if not first_name or not last_name or not email or not phone:
        return jsonify({'error': 'Missing required fields'}), 400
    
    connection = get_db_connection()
    if connection is None:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = connection.cursor()
        update_query = """
        UPDATE customers 
        SET first_name = %s, last_name = %s, email = %s, phone = %s, 
            address = %s, city = %s, state = %s, pincode = %s, country = %s
        WHERE id = %s
        """
        cursor.execute(update_query, (first_name, last_name, email, phone, address, city, state, pincode, country, customer_id))
        connection.commit()
        
        if cursor.rowcount > 0:
            print(f"Customer {customer_id} updated successfully")  # Debug log
            cursor.close()
            return jsonify({'message': 'Customer updated successfully'}), 200
        else:
            print(f"No rows updated for customer {customer_id}")  # Debug log
            cursor.close()
            return jsonify({'error': 'Customer not found'}), 404
    except Error as e:
        error_msg = str(e)
        print(f"Error updating customer: {error_msg}")  # Debug log
        if "Duplicate entry" in error_msg:
            return jsonify({'error': 'Email already exists'}), 409
        return jsonify({'error': f'Failed to update customer: {error_msg}'}), 500
    finally:
        if connection.is_connected():
            connection.close()

# Route to delete a customer (DELETE)
@app.route('/delete_customer/<int:customer_id>', methods=['DELETE'])
def delete_customer(customer_id):
    print(f"Received DELETE to /delete_customer/{customer_id}")  # Debug log
    connection = get_db_connection()
    if connection is None:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = connection.cursor()
        delete_query = "DELETE FROM customers WHERE id = %s"
        cursor.execute(delete_query, (customer_id,))
        connection.commit()
        
        if cursor.rowcount > 0:
            print(f"Customer {customer_id} deleted successfully")  # Debug log
            cursor.close()
            return jsonify({'message': 'Customer deleted successfully'}), 200
        else:
            print(f"No customer found to delete: {customer_id}")  # Debug log
            cursor.close()
            return jsonify({'error': 'Customer not found'}), 404
    except Error as e:
        print(f"Error deleting customer: {e}")  # Debug log
        return jsonify({'error': f'Failed to delete customer: {str(e)}'}), 500
    finally:
        if connection.is_connected():
            connection.close()

if __name__ == '__main__':
    app.run(host='0.0.0.0', debug=True)
