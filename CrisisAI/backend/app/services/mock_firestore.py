import uuid
import logging

logger = logging.getLogger("crisisai.mock_firestore")

class MockDocumentSnapshot:
    def __init__(self, doc_id, data):
        self.id = doc_id
        self._data = data
        self.exists = data is not None

    def to_dict(self):
        return self._data or {}

class MockDocumentReference:
    def __init__(self, collection_ref, doc_id):
        self.collection_ref = collection_ref
        self.id = doc_id

    def get(self):
        data = self.collection_ref.db._data.get(self.collection_ref.name, {}).get(self.id)
        return MockDocumentSnapshot(self.id, data)

    def set(self, document_data, merge=False):
        col = self.collection_ref.db._data.setdefault(self.collection_ref.name, {})
        if merge and self.id in col:
            col[self.id].update(document_data)
        else:
            col[self.id] = document_data
        return True

    def update(self, document_data):
        col = self.collection_ref.db._data.setdefault(self.collection_ref.name, {})
        if self.id not in col:
            col[self.id] = {}
        col[self.id].update(document_data)
        return True

class MockQuery:
    def __init__(self, collection_ref):
        self.collection_ref = collection_ref
        self._filters = []

    def where(self, field, op, value):
        self._filters.append((field, op, value))
        return self

    def stream(self):
        docs = self.collection_ref.db._data.get(self.collection_ref.name, {})
        for doc_id, data in docs.items():
            match = True
            for f_field, f_op, f_val in self._filters:
                val = data.get(f_field)
                if f_op == "==" and val != f_val:
                    match = False
                elif f_op == ">" and val <= f_val:
                    match = False
                elif f_op == "<" and val >= f_val:
                    match = False
                elif f_op == "in" and val not in f_val:
                    match = False
            if match:
                yield MockDocumentSnapshot(doc_id, data)

class MockCollectionReference:
    def __init__(self, db, name):
        self.db = db
        self.name = name

    def document(self, document_id=None):
        if not document_id:
            document_id = str(uuid.uuid4())
        return MockDocumentReference(self, document_id)

    def stream(self):
        docs = self.db._data.get(self.name, {})
        for doc_id, data in docs.items():
            yield MockDocumentSnapshot(doc_id, data)

    def where(self, field, op, value):
        q = MockQuery(self)
        return q.where(field, op, value)

class MockFirestore:
    """
    In-memory mock of Firestore to allow local development 
    without a firebase_service_account.json
    """
    def __init__(self):
        self._data = {}
        logger.info("MockFirestore initialized for local development.")

    def collection(self, name):
        return MockCollectionReference(self, name)
