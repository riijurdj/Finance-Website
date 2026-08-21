const tagService = require('../services/tag.service');

const getTags = async (req, res, next) => {
  try {
    const tags = await tagService.getTags(req.user._id);
    res.status(200).json({ success: true, data: { tags } });
  } catch (err) {
    next(err);
  }
};

const createTag = async (req, res, next) => {
  try {
    const tag = await tagService.createTag(req.user._id, req.body.name);
    res.status(201).json({ success: true, data: { tag } });
  } catch (err) {
    next(err);
  }
};

const deleteTag = async (req, res, next) => {
  try {
    await tagService.deleteTag(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { status: 'deleted' } });
  } catch (err) {
    next(err);
  }
};

module.exports = { getTags, createTag, deleteTag };
