import hashlib
from flask import Blueprint, jsonify, request
from flask_cors import cross_origin
from flask_jwt_extended import create_access_token
from postgrest.exceptions import APIError
from modules.supabase_client import SupabaseConfigError, get_supabase

auth_bp = Blueprint('auth', __name__, url_prefix='/api/v1/auth')


def _hash_password(password: str) -> str:
    # Preserve existing SHA-256 hash format for compatibility with migrated users.
    return hashlib.sha256(password.encode('utf-8')).hexdigest()


# Route for the user to login...
@auth_bp.route('/login', methods=['POST', 'OPTIONS'])
@cross_origin(supports_credentials=True)
def login():
    login_details = request.get_json(silent=True) or {}
    username = login_details.get('username')
    password = login_details.get('password')

    if not username or not password:
        return jsonify({'msg': 'Username and password are required'}), 400

    try:
        supabase = get_supabase()
        response = (
            supabase.table('users')
            .select('username, password')
            .eq('username', username)
            .limit(1)
            .execute()
        )
    except SupabaseConfigError as exc:
        return jsonify({'msg': str(exc)}), 503
    except APIError as exc:
        return jsonify({'msg': f'Database error: {exc.message}'}), 500

    if not response.data:
        return jsonify({'msg': 'User doesnot exits'}), 404

    user_from_db = response.data[0]
    encrypted_password = _hash_password(password)
    if encrypted_password == user_from_db['password']:
        access_token = create_access_token(identity=user_from_db['username'])
        return jsonify(access_token=access_token), 200

    return jsonify({'msg': 'The username or password is incorrect'}), 401


# Route for the user to register...
@auth_bp.route('/register', methods=['POST', 'OPTIONS'])
@cross_origin(supports_credentials=True)
def register():
    new_user = request.get_json(silent=True) or {}
    username = new_user.get('username')
    password = new_user.get('password')

    if not username or not password:
        return jsonify({'msg': 'Username and password are required'}), 400

    try:
        supabase = get_supabase()
        existing = (
            supabase.table('users')
            .select('id')
            .eq('username', username)
            .limit(1)
            .execute()
        )
        if existing.data:
            return jsonify({'msg': 'User already exists'}), 409

        # Only persist expected columns so extra request keys cannot break inserts.
        user_record = {
            'username': username,
            'password': _hash_password(password),
        }
        for optional_field in ('email', 'full_name', 'role'):
            if new_user.get(optional_field) is not None:
                user_record[optional_field] = new_user[optional_field]

        supabase.table('users').insert(user_record).execute()
        return jsonify({'msg': 'User created successfully'}), 201
    except SupabaseConfigError as exc:
        return jsonify({'msg': str(exc)}), 503
    except APIError as exc:
        if getattr(exc, 'code', None) == '23505':
            return jsonify({'msg': 'User already exists'}), 409
        return jsonify({'msg': f'Database error: {exc.message}'}), 500
