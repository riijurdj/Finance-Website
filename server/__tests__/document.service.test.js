const { DocumentService } = require('../services/document.service');

function makeMocks() {
  return {
    documentRepo: {
      create: jest.fn(),
      findAllForUser: jest.fn(),
      requireById: jest.fn(),
      deleteById: jest.fn(),
      deleteAllForUser: jest.fn().mockResolvedValue(true),
    },
    gridfsClient: {
      uploadBuffer: jest.fn(),
      openDownloadStream: jest.fn(),
      deleteFile: jest.fn().mockResolvedValue(true),
    },
  };
}

describe('DocumentService.uploadDocument', () => {
  it('rejects a file over the 20MB cap without touching GridFS', async () => {
    const mocks = makeMocks();
    const service = new DocumentService(mocks.documentRepo, mocks.gridfsClient);

    await expect(
      service.uploadDocument('u1', { buffer: Buffer.from('x'), filename: 'big.pdf', mimeType: 'application/pdf', size: 21 * 1024 * 1024 })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.gridfsClient.uploadBuffer).not.toHaveBeenCalled();
  });

  it('uploads to GridFS then creates the metadata row referencing the returned file id', async () => {
    const mocks = makeMocks();
    mocks.gridfsClient.uploadBuffer.mockResolvedValue('gfs-file-1');
    mocks.documentRepo.create.mockResolvedValue({ _id: 'd1', gridFsFileId: 'gfs-file-1' });

    const service = new DocumentService(mocks.documentRepo, mocks.gridfsClient);
    await service.uploadDocument('u1', { buffer: Buffer.from('x'), filename: 'statement.pdf', mimeType: 'application/pdf', size: 100, source: 'pdf_import' });

    expect(mocks.gridfsClient.uploadBuffer).toHaveBeenCalledWith(expect.any(Buffer), 'statement.pdf', { userId: 'u1' });
    expect(mocks.documentRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({
      filename: 'statement.pdf', gridFsFileId: 'gfs-file-1', source: 'pdf_import', status: 'stored',
    }));
  });
});

describe('DocumentService.deleteDocument', () => {
  it('throws NotFoundError when the document does not belong to this user, without touching GridFS', async () => {
    const mocks = makeMocks();
    mocks.documentRepo.requireById.mockRejectedValue(Object.assign(new Error('Document not found'), { code: 'NOT_FOUND' }));

    const service = new DocumentService(mocks.documentRepo, mocks.gridfsClient);
    await expect(service.deleteDocument('u1', 'd1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(mocks.gridfsClient.deleteFile).not.toHaveBeenCalled();
  });

  it('deletes the GridFS blob before the metadata row', async () => {
    const mocks = makeMocks();
    mocks.documentRepo.requireById.mockResolvedValue({ _id: 'd1', gridFsFileId: 'gfs-file-1' });

    const service = new DocumentService(mocks.documentRepo, mocks.gridfsClient);
    await service.deleteDocument('u1', 'd1');

    expect(mocks.gridfsClient.deleteFile).toHaveBeenCalledWith('gfs-file-1');
    expect(mocks.documentRepo.deleteById).toHaveBeenCalledWith('u1', 'd1');
  });
});

describe('DocumentService.deleteAllForUser', () => {
  it('deletes every GridFS blob before bulk-deleting the metadata rows', async () => {
    const mocks = makeMocks();
    mocks.documentRepo.findAllForUser.mockResolvedValue([
      { _id: 'd1', gridFsFileId: 'gfs-1' },
      { _id: 'd2', gridFsFileId: 'gfs-2' },
    ]);

    const service = new DocumentService(mocks.documentRepo, mocks.gridfsClient);
    await service.deleteAllForUser('u1');

    expect(mocks.gridfsClient.deleteFile).toHaveBeenCalledWith('gfs-1');
    expect(mocks.gridfsClient.deleteFile).toHaveBeenCalledWith('gfs-2');
    expect(mocks.documentRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
  });

  it('does nothing but still succeeds when the user has no documents', async () => {
    const mocks = makeMocks();
    mocks.documentRepo.findAllForUser.mockResolvedValue([]);

    const service = new DocumentService(mocks.documentRepo, mocks.gridfsClient);
    await service.deleteAllForUser('u1');

    expect(mocks.gridfsClient.deleteFile).not.toHaveBeenCalled();
    expect(mocks.documentRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
  });
});
