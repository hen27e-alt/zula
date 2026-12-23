"""Typed creative document outputs for ZOULA's story engine."""

from typing import Literal

from pydantic import BaseModel, Field


class DialogueLine(BaseModel):
    character: str = Field(min_length=1, max_length=120)
    text: str = Field(min_length=1, max_length=4000)
    parenthetical: str | None = Field(default=None, max_length=300)


class CharacterProfile(BaseModel):
    character_id: str = Field(min_length=1, max_length=120)
    name: str = Field(min_length=1, max_length=160)
    aliases: list[str] = Field(default_factory=list)
    narrative_function: str
    objective: str
    need: str
    fear: str
    flaw: str
    contradiction: str
    backstory: str
    voice: str
    arc: str
    relationships: list[str] = Field(default_factory=list)
    canonical_facts: list[str] = Field(default_factory=list)


class LoglineDocument(BaseModel):
    title: str
    logline: str = Field(min_length=10, max_length=1200)
    protagonist: str
    objective: str
    central_conflict: str
    stakes: str
    thematic_question: str | None = None


class StoryDocument(BaseModel):
    title: str
    logline: str
    premise: str
    beginning: str
    middle: str
    ending: str
    themes: list[str] = Field(default_factory=list)


class SynopsisDocument(BaseModel):
    title: str
    logline: str
    synopsis: str = Field(min_length=100)
    main_characters: list[CharacterProfile] = Field(default_factory=list)
    ending: str


class TreatmentDocument(BaseModel):
    title: str
    format: Literal['film', 'series', 'short_film', 'commercial', 'other'] = 'other'
    target_duration: str | None = None
    creative_intent: str
    treatment: str = Field(min_length=200)
    visual_language: str
    themes: list[str] = Field(default_factory=list)


class OutlineAct(BaseModel):
    act_number: int = Field(ge=1, le=5)
    title: str
    objective: str
    turning_point: str
    beats: list[str] = Field(min_length=1)


class OutlineDocument(BaseModel):
    title: str
    format: str
    acts: list[OutlineAct] = Field(min_length=1, max_length=5)


class StoryBeat(BaseModel):
    number: int = Field(ge=1)
    name: str
    description: str
    emotional_change: str
    plot_consequence: str


class BeatSheetDocument(BaseModel):
    title: str
    beats: list[StoryBeat] = Field(min_length=5)


class SceneDocument(BaseModel):
    scene_id: str
    heading: str
    location: str
    time_of_day: str
    summary: str
    action: list[str] = Field(default_factory=list)
    dialogue: list[DialogueLine] = Field(default_factory=list)
    transition: str | None = None


class DialogueDocument(BaseModel):
    scene_context: str
    intention: str
    lines: list[DialogueLine] = Field(min_length=1)


class LocationProfile(BaseModel):
    location_id: str
    name: str
    description: str
    story_function: str
    visual_notes: list[str] = Field(default_factory=list)


class SeriesBibleDocument(BaseModel):
    title: str
    premise: str
    genre: str
    tone: str
    format: str
    world_rules: list[str] = Field(min_length=1)
    characters: list[CharacterProfile] = Field(min_length=1)
    locations: list[LocationProfile] = Field(default_factory=list)
    timeline: list[str] = Field(default_factory=list)
    canon_facts: list[str] = Field(default_factory=list)


class ScreenplayDocument(BaseModel):
    title: str
    language: str
    format: str
    target_duration: str | None = None
    scenes: list[SceneDocument] = Field(min_length=1)


class StoryReviewDocument(BaseModel):
    overall_assessment: str
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    pacing_notes: list[str] = Field(default_factory=list)
    character_consistency_notes: list[str] = Field(default_factory=list)
    dialogue_notes: list[str] = Field(default_factory=list)
    actionable_recommendations: list[str] = Field(min_length=1)


class ContinuityIssue(BaseModel):
    severity: Literal['critical', 'high', 'medium', 'low']
    category: str
    detail: str
    affected_elements: list[str] = Field(default_factory=list)
    suggested_fix: str


class ContinuityReport(BaseModel):
    overall_assessment: str
    issues: list[ContinuityIssue] = Field(default_factory=list)
    unresolved_questions: list[str] = Field(default_factory=list)
    sources_reviewed: list[str] = Field(default_factory=list)


OUTPUT_MODELS: dict[str, type[BaseModel]] = {
    'story': StoryDocument,
    'logline': LoglineDocument,
    'synopsis': SynopsisDocument,
    'treatment': TreatmentDocument,
    'outline': OutlineDocument,
    'beat_sheet': BeatSheetDocument,
    'character': CharacterProfile,
    'scene': SceneDocument,
    'dialogue': DialogueDocument,
    'series_bible': SeriesBibleDocument,
    'screenplay': ScreenplayDocument,
    'story_review': StoryReviewDocument,
    'continuity_review': ContinuityReport,
}
